'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { setTimeout: sleep } = require('node:timers/promises');

const {
  createProcessSupervisor,
} = require('../lib/process-supervisor');

const {
  createCrashExperimentPlan,
  runCrashExperiment,
} = require('../lib/crash-experiment-runner');

const {
  createGatewayClient,
} = require('../lib/gateway-client');

const {
  createTelemetryCollector,
} = require('../lib/telemetry-collector');

const {
  createAnomalyCollector,
} = require('../lib/anomaly-collector');

const execFileAsync = promisify(execFile);

const ROOT = path.resolve(__dirname, '../..');

const PAYMENT_DIR = path.join(
  ROOT,
  'services',
  'payment-service'
);

const PAYMENT_PORT = 3003;

const PAYMENT_HEALTH =
  'http://127.0.0.1:3003/health';

const PLAN = createCrashExperimentPlan({
  seed: 42,
  rps: 2,
  stageDurationSeconds: 60,
});

function writeJson(file, data) {
  fs.writeFileSync(
    file,
    JSON.stringify(data, null, 2) + '\n',
    'utf8'
  );
}

function appendJson(file, data) {
  fs.appendFileSync(
    file,
    JSON.stringify(data) + '\n',
    'utf8'
  );
}

async function getListenerPids(port) {
  if (process.platform !== 'win32') {
    throw new Error(
      'This experiment currently requires Windows'
    );
  }

  if (!Number.isInteger(port)) {
    throw new Error('Invalid port');
  }

  const command = `
    $ErrorActionPreference = 'Stop'
    Get-NetTCPConnection -State Listen |
      Where-Object { $_.LocalPort -eq ${port} } |
      Select-Object -ExpandProperty OwningProcess -Unique
  `;

  const { stdout } = await execFileAsync(
    'powershell.exe',
    [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      command,
    ],
    {
      timeout: 5000,
      windowsHide: true,
    }
  );

  return stdout
    .split(/\r?\n/)
    .map(value => value.trim())
    .filter(Boolean)
    .map(Number)
    .filter(Number.isInteger);
}

async function verifyPaymentOwnership({ pid }) {
  const listeners = await getListenerPids(
    PAYMENT_PORT
  );

  return (
    listeners.length === 1 &&
    listeners[0] === pid
  );
}

async function checkEndpoint(url) {
  const response = await fetch(url, {
    redirect: 'error',
    signal: AbortSignal.timeout(5000),
  });

  if (!response.ok) {
    throw new Error(
      `Endpoint unavailable: ${url}`
    );
  }

  return response.json();
}

async function main() {
  const args = process.argv.slice(2);

  const allowedArgs = [
    '--dry-run',
    '--confirm-crash',
    '--confirm-inventory',
  ];

  if (args.some(arg => !allowedArgs.includes(arg))) {
    throw new Error('Unsupported command argument');
  }

  if (args.includes('--dry-run')) {
    console.log(JSON.stringify({
      dryRun: true,
      target: 'payment-service',
      seed: PLAN.seed,
      rps: PLAN.rps,
      stageDurationSeconds:
        PLAN.stageDurationSeconds,
      downtimeMs: PLAN.downtimeMs,
      totalPlannedRequests:
        PLAN.totalPlannedRequests,
      inventoryDemand: PLAN.inventoryDemand,
      planHash: PLAN.workload.planHash,
      paymentDirectory: PAYMENT_DIR,
    }, null, 2));

    return;
  }

  if (
    !args.includes('--confirm-crash') ||
    !args.includes('--confirm-inventory')
  ) {
    throw new Error(
      'Explicit crash and inventory confirmation required'
    );
  }

  if (process.platform !== 'win32') {
    throw new Error(
      'Windows ownership verification is required'
    );
  }

  if (
    !fs.existsSync(
      path.join(PAYMENT_DIR, 'src', 'server.js')
    ) ||
    !fs.existsSync(
      path.join(PAYMENT_DIR, '.env')
    )
  ) {
    throw new Error(
      'Payment Service configuration is missing'
    );
  }

  const listeners = await getListenerPids(
    PAYMENT_PORT
  );

  if (listeners.length > 0) {
    throw new Error(
      'Payment port is occupied. Stop the existing Payment Service first.'
    );
  }

  // Verify infrastructure before launching
  // the supervised Payment Service.

  await checkEndpoint(
    'http://127.0.0.1:9090/api/v1/status/buildinfo'
  );

  await checkEndpoint(
    'http://127.0.0.1:4000/api/anomaly/services/order-service'
  );

  const gatewayClient = createGatewayClient();

  await gatewayClient.login({
    username:
      process.env.WORKLOAD_USERNAME || 'alice',
    password:
      process.env.WORKLOAD_PASSWORD || 'alice-pass',
  });

  const experimentId = randomUUID();

  const resultsDir = path.join(
    ROOT,
    'chaos-simulator',
    'results',
    experimentId
  );

  fs.mkdirSync(resultsDir, {
    recursive: true,
  });

  const files = {
    metadata: path.join(
      resultsDir, 'metadata.json'
    ),
    plan: path.join(
      resultsDir, 'workload-plan.json'
    ),
    events: path.join(
      resultsDir, 'events.jsonl'
    ),
    requests: path.join(
      resultsDir, 'requests.jsonl'
    ),
    anomaly: path.join(
      resultsDir, 'anomaly.jsonl'
    ),
    prometheus: path.join(
      resultsDir, 'prometheus.json'
    ),
    processLog: path.join(
      resultsDir, 'payment-process.log'
    ),
    summary: path.join(
      resultsDir, 'summary.json'
    ),
  };

  const abort = new AbortController();
  const monitorAbort = new AbortController();

  let currentStage = 'transition';
  let evidenceFailure = null;
  let monitorFailure = null;
  let telemetryFailure = null;
  let executionFailure = null;
  let cleanupFailure = null;

  let persistedRequests = 0;
  let persistedSnapshots = 0;

  let experimentResult = null;
  let monitorResult = null;
  let telemetryResult = null;
  let monitorPromise = null;

  let supervisor = null;
  let outputFd = null;
  let collectionStart = null;
  let collectionEnd = null;

  const createdAt = new Date().toISOString();

  function record(file, data) {
    try {
      appendJson(file, data);
      return true;
    } catch (error) {
      evidenceFailure = error.message;
      abort.abort(error);
      return false;
    }
  }

  function onEvent(event) {
    if (event.type === 'stage_started') {
      currentStage = event.stage;
    }

    if (event.type === 'stage_finished') {
      currentStage = 'transition';
    }

    record(files.events, event);

    console.log(
      `[${event.timestamp}] ${event.type}` +
      (event.stage ? `: ${event.stage}` : '')
    );
  }

  function cancel() {
    console.log(
      '\nCancellation requested. Waiting for recovery and cleanup.'
    );

    abort.abort(
      new Error('Operator cancellation')
    );
  }

  process.on('SIGINT', cancel);
  process.on('SIGTERM', cancel);

  try {
    writeJson(files.metadata, {
      experimentId,
      createdAt,
      target: 'payment-service',
      faultType: 'process_crash',
      platform: process.platform,
      nodeVersion: process.version,
      seed: PLAN.seed,
      rps: PLAN.rps,
      downtimeMs: PLAN.downtimeMs,
      stageDurationSeconds:
        PLAN.stageDurationSeconds,
      totalPlannedRequests:
        PLAN.totalPlannedRequests,
      inventoryDemand: PLAN.inventoryDemand,
      planHash: PLAN.workload.planHash,
      httpChaosEnabled: false,
      anomalyIntervalMs: 15000,
      prometheusStepSeconds: 5,
    });

    writeJson(files.plan, PLAN);

    for (const file of [
      files.events,
      files.requests,
      files.anomaly,
    ]) {
      fs.writeFileSync(file, '', 'utf8');
    }

    outputFd = fs.openSync(
      files.processLog,
      'a'
    );

    supervisor = createProcessSupervisor({
      name: 'payment-service',
      cwd: PAYMENT_DIR,

      args: [
        '--env-file=.env',
        'src/server.js',
      ],

      healthUrl: PAYMENT_HEALTH,

      startupTimeoutMs: 30000,
      shutdownTimeoutMs: 5000,
      healthIntervalMs: 250,
      healthRequestTimeoutMs: 1000,

      verifyOwnership: verifyPaymentOwnership,
      outputFd,
      onEvent,
    });

    console.log(
      `Experiment ID: ${experimentId}`
    );

    console.log(
      `Evidence directory: ${resultsDir}`
    );

    await supervisor.start({
      signal: abort.signal,
    });

    // Allow Prometheus to observe the new process.
    await sleep(
      10000,
      undefined,
      { signal: abort.signal }
    );

    collectionStart =
      new Date().toISOString();

    const anomalyCollector =
      createAnomalyCollector();

    monitorPromise = anomalyCollector.monitor({
      getStage: () => currentStage,
      signal: monitorAbort.signal,
      intervalMs: 15000,

      onSnapshot(snapshot) {
        if (record(files.anomaly, snapshot)) {
          persistedSnapshots++;
        }
      },
    }).catch(error => {
      monitorFailure = error.message;
      abort.abort(error);
      return null;
    });

    experimentResult = await runCrashExperiment({
      experimentPlan: PLAN,
      supervisor,
      gatewayClient,
      maxConcurrency: 8,
      requestTimeoutMs: 10000,
      signal: abort.signal,

      onEvent,

      onResult(result) {
        if (record(files.requests, result)) {
          persistedRequests++;
        }

        if (persistedRequests % 25 === 0) {
          console.log(
            `Recorded ${persistedRequests}/` +
            PLAN.totalPlannedRequests +
            ' requests'
          );
        }
      },
    });

  } catch (error) {
    executionFailure = error.message;

  } finally {
    currentStage = 'transition';

    monitorAbort.abort();

    if (monitorPromise) {
      monitorResult = await monitorPromise;
    }

    // Collect telemetry before stopping the
    // recovered supervised process.

    if (collectionStart) {
      try {
        await sleep(6000);

        collectionEnd =
          new Date().toISOString();

        const telemetryCollector =
          createTelemetryCollector();

        telemetryResult =
          await telemetryCollector.collect({
            start: collectionStart,
            end: collectionEnd,
            stepSeconds: 5,
          });

        writeJson(
          files.prometheus,
          telemetryResult
        );

      } catch (error) {
        telemetryFailure = error.message;
      }
    }

    const finalStateBeforeCleanup =
      supervisor?.getState() ?? null;

    if (supervisor) {
      try {
        await supervisor.stop();
      } catch (error) {
        cleanupFailure = error.message;
      }
    }

    if (outputFd !== null) {
      fs.closeSync(outputFd);
    }

    const finalStateAfterCleanup =
      supervisor?.getState() ?? null;

    const completed = Boolean(
      experimentResult?.completed &&
      !abort.signal.aborted &&
      !evidenceFailure &&
      !monitorFailure &&
      !telemetryFailure &&
      !executionFailure &&
      !cleanupFailure &&
      persistedRequests ===
        PLAN.totalPlannedRequests &&
      persistedSnapshots > 0 &&
      monitorResult?.failedObservations === 0 &&
      telemetryResult?.allQueriesSucceeded &&
      finalStateAfterCleanup?.running === false
    );

    const summary = {
      experimentId,
      completed,
      createdAt,
      finishedAt: new Date().toISOString(),
      collectionStart,
      collectionEnd,
      persistedRequests,
      persistedSnapshots,
      experiment: experimentResult,
      anomalyMonitoring: monitorResult,

      telemetry: telemetryResult
        ? {
            successfulQueries:
              telemetryResult.successfulQueries,
            failedQueries:
              telemetryResult.failedQueries,
            emptyMetrics:
              telemetryResult.emptyMetrics,
          }
        : null,

      finalStateBeforeCleanup,
      finalStateAfterCleanup,
      evidenceFailure,
      monitorFailure,
      telemetryFailure,
      executionFailure,
      cleanupFailure,
      cancelled: abort.signal.aborted,

      manualPaymentRestartRequired: true,
    };

    try {
      writeJson(files.summary, summary);

      console.log(
        JSON.stringify(summary, null, 2)
      );

    } finally {
      process.removeListener('SIGINT', cancel);
      process.removeListener('SIGTERM', cancel);
    }

    console.log(
      `Evidence saved to: ${resultsDir}`
    );

    console.log(
      'Restart the regular Payment Service after this experiment.'
    );

    if (!completed) {
      process.exitCode = 1;
    }
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});