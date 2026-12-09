'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { parseArgs } = require('node:util');
const { setTimeout: sleep } = require('node:timers/promises');

const {
  createExperimentPlan,
  runExperiment,
} = require('../lib/experiment-runner');

const {
  createFaultClient,
} = require('../lib/fault-client');

const {
  createGatewayClient,
} = require('../lib/gateway-client');

const {
  createTelemetryCollector,
} = require('../lib/telemetry-collector');

const {
  createAnomalyCollector,
} = require('../lib/anomaly-collector');

function parseOptions(args = process.argv.slice(2)) {
  const { values } = parseArgs({
    args,
    strict: true,
    options: {
      seed: {
        type: 'string',
        default: '42',
      },
      rps: {
        type: 'string',
        default: '2',
      },
      duration: {
        type: 'string',
        default: '60',
      },
      fault: {
        type: 'string',
        default: 'latency',
      },
      delay: {
        type: 'string',
      },
      concurrency: {
        type: 'string',
        default: '8',
      },
      'request-timeout': {
        type: 'string',
        default: '10000',
      },
      'observation-interval': {
        type: 'string',
        default: '15000',
      },
      'dry-run': {
        type: 'boolean',
        default: false,
      },
      'confirm-chaos': {
        type: 'boolean',
        default: false,
      },
    },
  });

  const delayDefaults = {
    latency: 500,
    timeout: 3000,
    http_500: 0,
  };

  const options = {
    seed: Number(values.seed),
    rps: Number(values.rps),
    stageDurationSeconds: Number(values.duration),
    faultType: values.fault,
    delayMs: Number(
      values.delay ?? delayDefaults[values.fault]
    ),
    maxConcurrency: Number(values.concurrency),
    requestTimeoutMs: Number(
      values['request-timeout']
    ),
    observationIntervalMs: Number(
      values['observation-interval']
    ),
    dryRun: values['dry-run'],
    confirmChaos: values['confirm-chaos'],
  };

  function validateInteger(value, min, max, name) {
    if (
      !Number.isInteger(value) ||
      value < min ||
      value > max
    ) {
      throw new Error(`Invalid ${name}`);
    }
  }

  validateInteger(
    options.maxConcurrency,
    1,
    32,
    'concurrency'
  );

  validateInteger(
    options.requestTimeoutMs,
    1,
    30000,
    'request timeout'
  );

  validateInteger(
    options.observationIntervalMs,
    5000,
    60000,
    'observation interval'
  );

  return options;
}

function writeJson(file, data) {
  fs.writeFileSync(
    file,
    JSON.stringify(data, null, 2) + '\n',
    'utf8'
  );
}

function appendJsonLine(file, data) {
  fs.appendFileSync(
    file,
    JSON.stringify(data) + '\n',
    'utf8'
  );
}

async function getLocalJson(url, signal) {
  const timeoutSignal = AbortSignal.timeout(5000);

  const response = await fetch(url, {
    method: 'GET',
    redirect: 'error',
    signal: signal
      ? AbortSignal.any([signal, timeoutSignal])
      : timeoutSignal,
  });

  if (!response.ok) {
    throw new Error(
      `Preflight request failed: HTTP ${response.status}`
    );
  }

  return response.json();
}

async function verifyInventory(demand, signal) {
  const inventory = await getLocalJson(
    'http://127.0.0.1:3004/inventory',
    signal
  );

  if (!Array.isArray(inventory.products)) {
    throw new Error('Invalid inventory response');
  }

  const checks = [];

  for (const [productId, required] of
    Object.entries(demand)) {

    const product = inventory.products.find(
      item => item.productId === productId
    );

    const available = product?.stock;

    if (
      !Number.isInteger(available) ||
      available < required
    ) {
      throw new Error(
        `Insufficient inventory for ${productId}: ` +
        `required=${required}, available=${available}`
      );
    }

    checks.push({
      productId,
      required,
      available,
      sufficient: true,
    });
  }

  return checks;
}

async function preflight({
  experimentPlan,
  faultClient,
  gatewayClient,
  signal,
}) {
  signal?.throwIfAborted();

  const gatewayHealth = await getLocalJson(
    'http://127.0.0.1:3000/health/services',
    signal
  );

  if (
    gatewayHealth.status !== 'ok' ||
    !Array.isArray(gatewayHealth.services) ||
    gatewayHealth.services.length !== 5 ||
    gatewayHealth.services.some(
      service => service.status !== 'up'
    )
  ) {
    throw new Error(
      'Not all downstream services are healthy'
    );
  }

  const inventory = await verifyInventory(
    experimentPlan.inventoryDemand,
    signal
  );

  const anomalyHealth = await getLocalJson(
    'http://127.0.0.1:8001/health',
    signal
  );

  if (
    anomalyHealth.status !== 'ok' ||
    anomalyHealth.model_loaded !== true
  ) {
    throw new Error('Anomaly model is not ready');
  }

  const controlPlaneHealth = await getLocalJson(
    'http://127.0.0.1:4000/health',
    signal
  );

  if (controlPlaneHealth.status !== 'ok') {
    throw new Error('Control plane is not healthy');
  }

  const prometheus = await getLocalJson(
    'http://127.0.0.1:9090/api/v1/targets',
    signal
  );

  const targets = prometheus.data?.activeTargets;

  if (
    prometheus.status !== 'success' ||
    !Array.isArray(targets) ||
    targets.length < 7 ||
    targets.some(target => target.health !== 'up')
  ) {
    throw new Error(
      'Prometheus scrape targets are not healthy'
    );
  }

  const faultStatus = await faultClient.status();

  if (faultStatus.activeFault !== null) {
    throw new Error(
      'Another chaos fault is already active'
    );
  }

  signal?.throwIfAborted();

  const authentication = await gatewayClient.login({
    username:
      process.env.WORKLOAD_USERNAME || 'alice',
    password:
      process.env.WORKLOAD_PASSWORD || 'alice-pass',
    signal: AbortSignal.any([
      signal,
      AbortSignal.timeout(5000),
    ]),
  });

  return {
    checkedAt: new Date().toISOString(),
    gatewayHealth,
    inventory,
    anomalyHealth,
    controlPlaneHealth,
    prometheusTargets: targets.map(target => ({
      job: target.labels?.job,
      health: target.health,
      scrapeUrl: target.scrapeUrl,
    })),
    faultStatus,
    authentication,
  };
}

async function main() {
  const options = parseOptions();

  const experimentPlan = createExperimentPlan({
    seed: options.seed,
    rps: options.rps,
    stageDurationSeconds:
      options.stageDurationSeconds,
    faultType: options.faultType,
    delayMs: options.delayMs,
  });

  const {
    workload,
    ...planSummary
  } = experimentPlan;

  console.log('\n--- Experiment plan ---');

  console.log(JSON.stringify({
    ...planSummary,
    planHash: workload.planHash,
    maxConcurrency: options.maxConcurrency,
    requestTimeoutMs: options.requestTimeoutMs,
    observationIntervalMs:
      options.observationIntervalMs,
  }, null, 2));

  if (options.dryRun) {
    console.log(
      '\nDry run complete. No HTTP requests sent.'
    );

    return;
  }

  if (!options.confirmChaos) {
    throw new Error(
      'Live experiments require --confirm-chaos'
    );
  }

  const token = process.env.CHAOS_CONTROL_TOKEN;

  if (typeof token !== 'string' || token.length < 32) {
    throw new Error(
      'CHAOS_CONTROL_TOKEN must contain at least 32 characters'
    );
  }

  const experimentId = randomUUID();

  const directory = path.resolve(
    __dirname,
    '../results',
    experimentId
  );

  fs.mkdirSync(directory, {
    recursive: true,
  });

  const files = {
    metadata: path.join(directory, 'metadata.json'),
    plan: path.join(directory, 'experiment-plan.json'),
    preflight: path.join(directory, 'preflight.json'),
    events: path.join(directory, 'events.jsonl'),
    requests: path.join(directory, 'requests.jsonl'),
    anomalies: path.join(directory, 'anomalies.jsonl'),
    telemetry: path.join(directory, 'prometheus.json'),
    summary: path.join(directory, 'summary.json'),
  };

  const controller = new AbortController();

  const monitorController = new AbortController();

  let currentStage = 'transition';
  let monitorTask = null;
  let monitorSummary = null;
  let monitorFailure = null;
  let telemetryFailure = null;
  let experimentSummary = null;
  let telemetrySummary = null;
  let fatalFailure = null;

  let recordedRequests = 0;
  let recordedSnapshots = 0;

  function interrupt() {
    console.log(
      '\nCancellation requested. Waiting for safe cleanup...'
    );

    controller.abort();
    monitorController.abort();
  }

  process.on('SIGINT', interrupt);
  process.on('SIGTERM', interrupt);

  const faultClient = createFaultClient({
    token,
  });

  const gatewayClient = createGatewayClient({
    gateway: 'http://127.0.0.1:3000',
  });

  const telemetryCollector =
    createTelemetryCollector();

  const anomalyCollector =
    createAnomalyCollector();

  function recordEvent(event) {
    if (event.type === 'stage_started') {
      currentStage = event.stage;

      console.log(
        `\n--- ${event.stage.toUpperCase()} STAGE ---`
      );
    }

    if (
      event.type === 'stage_finished' ||
      event.type === 'fault_activation_started' ||
      event.type === 'fault_cleanup_started' ||
      event.type === 'experiment_finished'
    ) {
      currentStage = 'transition';
    }

    appendJsonLine(files.events, {
      experimentId,
      ...event,
    });

    if (event.type === 'fault_activated') {
      console.log('Controlled fault activated.');
    }

    if (event.type === 'fault_cleared') {
      console.log('Fault cleanup verified.');
    }
  }

  try {
    writeJson(files.metadata, {
      experimentId,
      experimentType: 'controlled_payment_fault',
      targetService: 'payment-service',
      createdAt: new Date().toISOString(),
      seed: options.seed,
      planHash: workload.planHash,
      nodeVersion: process.version,
      platform: process.platform,
      options,
      workloadVersion: workload.version,
      observationWindowSeconds: 30,
      telemetryStepSeconds: 5,
    });

    writeJson(files.plan, experimentPlan);

    for (const file of [
      files.events,
      files.requests,
      files.anomalies,
    ]) {
      fs.writeFileSync(file, '', 'utf8');
    }

    console.log('\nRunning experiment preflight...');

    const checks = await preflight({
      experimentPlan,
      faultClient,
      gatewayClient,
      signal: controller.signal,
    });

    writeJson(files.preflight, checks);

    console.log('Preflight successful.');
    console.log(`Experiment ID: ${experimentId}`);

    monitorTask = anomalyCollector.monitor({
      getStage: () => currentStage,

      signal: AbortSignal.any([
        controller.signal,
        monitorController.signal,
      ]),

      intervalMs: options.observationIntervalMs,

      onSnapshot(snapshot) {
        appendJsonLine(files.anomalies, {
          experimentId,
          ...snapshot,
        });

        recordedSnapshots++;

        console.log(
          `Anomaly snapshot ${recordedSnapshots}: ` +
          `${snapshot.successfulObservations}/` +
          `${snapshot.expectedObservations} observations ` +
          `(${snapshot.stage})`
        );
      },
    }).then(result => {
      monitorSummary = result;
    }).catch(error => {
      monitorFailure = String(
        error?.message ?? error
      );

      // An evidence-recording failure must stop
      // the workload and trigger fault cleanup.
      controller.abort();
    });

    experimentSummary = await runExperiment({
      experimentPlan,
      faultClient,
      gatewayClient,
      maxConcurrency: options.maxConcurrency,
      requestTimeoutMs: options.requestTimeoutMs,
      signal: controller.signal,

      onEvent: recordEvent,

      onResult(result) {
        appendJsonLine(files.requests, {
          experimentId,
          ...result,
        });

        recordedRequests++;

        if (
          recordedRequests % 30 === 0 ||
          recordedRequests ===
            experimentPlan.totalPlannedRequests
        ) {
          console.log(
            `Recorded ${recordedRequests}/` +
            `${experimentPlan.totalPlannedRequests}`
          );
        }
      },
    });

  } catch (error) {
    fatalFailure = String(
      error?.message ?? error
    );

    console.error(
      'Experiment execution failed:',
      fatalFailure
    );

  } finally {
    currentStage = 'transition';

    monitorController.abort();

    if (monitorTask) {
      await monitorTask;
    }

    // Additional safety check if the runner
    // encountered an unexpected exception.
    const state = faultClient.getState();

    if (
      state.ownedFault ||
      state.activationUncertain
    ) {
      try {
        const cleanup = await faultClient.clear();

        console.log(
          'Final cleanup verified:',
          cleanup.cleanupVerified
        );
      } catch (error) {
        fatalFailure = [
          fatalFailure,
          `Final cleanup failed: ${error.message}`,
        ].filter(Boolean).join('; ');

        console.error(
          'Fault cleanup could not be verified. ' +
          'Automatic fault expiration remains the fallback.'
        );
      }
    }
  }

  try {
    if (
      experimentSummary?.startedAt &&
      experimentSummary?.endedAt &&
      !controller.signal.aborted
    ) {
      console.log(
        '\nWaiting for final Prometheus scrape...'
      );

      await sleep(
        6000,
        undefined,
        { signal: controller.signal }
      );

      const telemetry = await telemetryCollector.collect({
        start: experimentSummary.startedAt,
        end: experimentSummary.endedAt,
        stepSeconds: 5,
        signal: controller.signal,
      });

      writeJson(files.telemetry, telemetry);

      telemetrySummary = {
        totalQueries: telemetry.totalQueries,
        successfulQueries:
          telemetry.successfulQueries,
        failedQueries: telemetry.failedQueries,
        allQueriesSucceeded:
          telemetry.allQueriesSucceeded,
        emptyMetrics: telemetry.emptyMetrics,
        errors: telemetry.errors,
      };
    }
  } catch (error) {
    telemetryFailure = String(
      error?.message ?? error
    );
  }

  const finalFaultState = faultClient.getState();

  const evidenceComplete = Boolean(
    experimentSummary?.completed &&
    recordedRequests ===
      experimentPlan.totalPlannedRequests &&
    recordedSnapshots > 0 &&
    monitorSummary?.failedObservations === 0 &&
    telemetrySummary?.allQueriesSucceeded &&
    !monitorFailure &&
    !telemetryFailure &&
    !fatalFailure &&
    !finalFaultState.ownedFault &&
    !finalFaultState.activationUncertain &&
    !controller.signal.aborted
  );

  const summary = {
    experimentId,
    targetService: 'payment-service',

    completed: Boolean(
      experimentSummary?.completed &&
      !fatalFailure &&
      !controller.signal.aborted
    ),

    evidenceComplete,
    interrupted: controller.signal.aborted,

    recordedRequests,
    recordedSnapshots,

    experiment: experimentSummary,
    anomalyCollection: monitorSummary,
    telemetryCollection: telemetrySummary,

    monitorFailure,
    telemetryFailure,
    fatalFailure,

    finalFaultState,

    evidenceDirectory: directory,
    finishedAt: new Date().toISOString(),
  };

  try {
    writeJson(files.summary, summary);

    console.log('\n--- Final experiment summary ---');
    console.log(JSON.stringify(summary, null, 2));

    if (!summary.completed || !evidenceComplete) {
      process.exitCode = 1;
    }
  } finally {
    process.removeListener('SIGINT', interrupt);
    process.removeListener('SIGTERM', interrupt);
  }
}

if (require.main === module) {
  main().catch(error => {
    console.error(
      'Chaos experiment failed:',
      error.message
    );

    process.exitCode = 1;
  });
}

module.exports = {
  parseOptions,
  verifyInventory,
  preflight,
  main,
};