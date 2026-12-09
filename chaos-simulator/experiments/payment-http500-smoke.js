'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { setTimeout: sleep } = require('node:timers/promises');

const BASE_URL = 'http://127.0.0.1:3003';
const PROMETHEUS_URL = 'http://127.0.0.1:9090';
const ANOMALY_URL =
  'http://127.0.0.1:4000/api/anomaly/services/payment-service';

const TOKEN = process.env.CHAOS_CONTROL_TOKEN;

const STAGE_DURATION_MS = 60_000;
const FAULT_DURATION_MS = 70_000;
const REQUEST_INTERVAL_MS = 500;
const REQUEST_TIMEOUT_MS = 2000;

const experimentId = randomUUID();

const outputDir = path.resolve(
  __dirname,
  '../results',
  experimentId
);

const results = [];
const stages = {};

const interruption = new AbortController();

let interrupted = false;
let ownedFault = null;
let cleanupVerified = false;
let activationUncertain = false;
let recoveryTimeMs = null;
let recoveryStartedAt = null;

function timestamp() {
  return new Date().toISOString();
}

function appendRecord(filename, record) {
  fs.appendFileSync(
    path.join(outputDir, filename),
    JSON.stringify(record) + '\n',
    'utf8'
  );
}

function writeJson(filename, data) {
  fs.writeFileSync(
    path.join(outputDir, filename),
    JSON.stringify(data, null, 2),
    'utf8'
  );
}

function event(type, details = {}) {
  appendRecord('events.jsonl', {
    experimentId,
    timestamp: timestamp(),
    type,
    ...details,
  });
}

function handleInterrupt() {
  if (interrupted) {
    console.log('Cleanup already in progress.');
    return;
  }

  interrupted = true;

  console.log(
    '\nInterruption received. Stopping workload safely...'
  );

  interruption.abort();
}

function checkInterrupted() {
  if (interrupted) {
    throw new Error('Experiment interrupted');
  }
}

async function control(route, method = 'GET', body) {
  const response = await fetch(
    `${BASE_URL}/internal/chaos/${route}`,
    {
      method,
      headers: {
        'x-chaos-token': TOKEN,
        'content-type': 'application/json',
      },
      body: body === undefined
        ? undefined
        : JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    }
  );

  const data = await response.json();

  if (!response.ok) {
    const error = new Error(
      `Chaos control failed: HTTP ${response.status}`
    );

    error.status = response.status;

    throw error;
  }

  return data;
}

async function sendPayment(stage) {
  const startedAt = performance.now();
  const requestTimestamp = timestamp();
  const orderId = randomUUID();

  let status;
  let errorCode = null;

  try {
    const response = await fetch(
      `${BASE_URL}/payments`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          orderId,
          amountCents: 1999,
          currency: 'USD',
        }),
        signal: AbortSignal.any([
          interruption.signal,
          AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        ]),
      }
    );

    status = response.status;

    const body = await response.json();

    errorCode = body.error?.code || null;

  } catch (error) {
    status = interrupted
      ? 'INTERRUPTED'
      : 'REQUEST_FAILED';

    errorCode = error.name;
  }

  const record = {
    experimentId,
    stage,
    orderId,
    timestamp: requestTimestamp,
    completedAt: timestamp(),
    status,
    errorCode,
    latencyMs: Number(
      (performance.now() - startedAt).toFixed(2)
    ),
  };

  results.push(record);

  appendRecord('requests.jsonl', record);

  if (
    stage === 'recovery' &&
    status === 201 &&
    recoveryTimeMs === null
  ) {
    recoveryTimeMs = Number(
      (performance.now() - recoveryStartedAt).toFixed(2)
    );

    event('first_successful_recovery_request', {
      recoveryTimeMs,
    });
  }
}

async function collectAnomaly(stage) {
  try {
    const response = await fetch(ANOMALY_URL, {
      signal: AbortSignal.timeout(3000),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    appendRecord('anomaly.jsonl', {
      experimentId,
      stage,
      timestamp: timestamp(),
      data: await response.json(),
    });

  } catch (error) {
    event('anomaly_collection_failed', {
      stage,
      error: error.message,
    });
  }
}

async function runStage(stage) {
  checkInterrupted();

  stages[stage] = {
    startedAt: timestamp(),
    completedAt: null,
    completed: false,
  };

  event('stage_started', { stage });

  console.log(
    `\nStarting ${stage}: ${stages[stage].startedAt}`
  );

  const deadline = performance.now() + STAGE_DURATION_MS;

  let nextAnomalySample = performance.now() + 35_000;

  while (performance.now() < deadline) {
    checkInterrupted();

    const startedAt = performance.now();

    await sendPayment(stage);

    if (performance.now() >= nextAnomalySample) {
      await collectAnomaly(stage);
      nextAnomalySample = performance.now() + 15_000;
    }

    const wait = Math.min(
      deadline - performance.now(),
      REQUEST_INTERVAL_MS -
        (performance.now() - startedAt)
    );

    if (wait > 0) {
      await sleep(wait, undefined, {
        signal: interruption.signal,
      });
    }
  }

  checkInterrupted();

  stages[stage].completedAt = timestamp();
  stages[stage].completed = true;

  event('stage_completed', { stage });

  console.log(`Completed ${stage}`);
}

async function activateFault() {
  const current = await control('status');

  if (current.activeFault) {
    throw new Error('Another fault is already active');
  }

  checkInterrupted();

  activationUncertain = true;

  try {
    const response = await control('activate', 'POST', {
      type: 'http_500',
      durationMs: FAULT_DURATION_MS,
    });

    ownedFault = response.activeFault;

    activationUncertain = false;

    if (!ownedFault) {
      throw new Error('Activation response missing fault');
    }

    event('fault_activated', {
      fault: ownedFault,
    });

  } catch (error) {
    if (error.status === 409 || error.status === 400 ||
        error.status === 401 || error.status === 403 ||
        error.status === 404) {
      activationUncertain = false;
    }

    throw error;
  }
}

async function clearOwnedFault() {
  if (!ownedFault) {
    return;
  }

  const current = await control('status');

  if (current.activeFault) {
    if (
      current.activeFault.startedAt !== ownedFault.startedAt ||
      current.activeFault.type !== ownedFault.type
    ) {
      throw new Error(
        'Active fault does not match this experiment'
      );
    }

    await control('clear', 'DELETE');
  }

  const verified = await control('status');

  if (verified.activeFault !== null) {
    throw new Error('Fault cleanup could not be verified');
  }

  ownedFault = null;
  cleanupVerified = true;

  event('fault_cleanup_verified');
}

async function collectPrometheus(startTime, endTime) {
  const queries = {
    requestRate:
      'sum by (http_response_status_code) ' +
      '(rate(http_server_request_duration_seconds_count' +
      '{job="payment-service",http_route="/payments"}[30s]))',

    errorRate:
      'sum(rate(http_server_request_duration_seconds_count' +
      '{job="payment-service",http_route="/payments",' +
      'http_response_status_code=~"5.."}[30s]))',

    p95Latency:
      'histogram_quantile(0.95, ' +
      'sum by (le) (rate(' +
      'http_server_request_duration_seconds_bucket' +
      '{job="payment-service",http_route="/payments"}[30s])))',

    serviceUp:
      'up{job="payment-service"}',
  };

  const evidence = {};

  for (const [name, query] of Object.entries(queries)) {
    try {
      const params = new URLSearchParams({
        query,
        start: String(Date.parse(startTime) / 1000),
        end: String(Date.parse(endTime) / 1000),
        step: '5s',
      });

      const response = await fetch(
        `${PROMETHEUS_URL}/api/v1/query_range?${params}`,
        {
          signal: AbortSignal.timeout(5000),
        }
      );

      const data = await response.json();

      if (!response.ok || data.status !== 'success') {
        throw new Error(`Prometheus HTTP ${response.status}`);
      }

      evidence[name] = {
        query,
        data: data.data,
      };

    } catch (error) {
      evidence[name] = {
        query,
        error: error.message,
      };
    }
  }

  writeJson('prometheus.json', evidence);

  return evidence;
}

function summarize() {
  return ['normal', 'fault', 'recovery'].map(stage => {
    const rows = results.filter(
      row => row.stage === stage
    );

    const statuses = {};

    for (const row of rows) {
      statuses[row.status] =
        (statuses[row.status] || 0) + 1;
    }

    const expectedStatus = stage === 'fault'
      ? 500
      : 201;

    const matching = rows.filter(row =>
      row.status === expectedStatus &&
      (
        stage !== 'fault' ||
        row.errorCode === 'CHAOS_INJECTED_FAILURE'
      )
    ).length;

    return {
      stage,
      completed: stages[stage]?.completed || false,
      requests: rows.length,
      statuses,
      expectedStatus,
      matchingRequests: matching,
      matchRate: rows.length
        ? matching / rows.length
        : null,
      averageLatencyMs: rows.length
        ? Number((
            rows.reduce(
              (sum, row) => sum + row.latencyMs,
              0
            ) / rows.length
          ).toFixed(2))
        : null,
    };
  });
}

async function main() {
  if (!TOKEN || TOKEN.length < 32) {
    throw new Error(
      'CHAOS_CONTROL_TOKEN is missing or invalid'
    );
  }

  fs.mkdirSync(outputDir, { recursive: true });

  const startedAt = timestamp();

  writeJson('metadata.json', {
    schemaVersion: 1,
    experimentId,
    startedAt,
    service: 'payment-service',
    faultType: 'http_500',
    stageDurationMs: STAGE_DURATION_MS,
    faultDurationMs: FAULT_DURATION_MS,
    requestIntervalMs: REQUEST_INTERVAL_MS,
    requestTimeoutMs: REQUEST_TIMEOUT_MS,
    telemetrySource: 'live-prometheus',
    workload: 'direct-payment',
    seed: null,
    nodeVersion: process.version,
  });

  process.on('SIGINT', handleInterrupt);
  process.on('SIGTERM', handleInterrupt);

  let failure = null;

  console.log(`Experiment: ${experimentId}`);
  console.log(`Evidence directory: ${outputDir}`);

  try {
    const initial = await control('status');

    if (!initial.enabled || initial.activeFault) {
      throw new Error(
        'Chaos must be enabled with no active fault'
      );
    }

    await runStage('normal');

    await activateFault();

    await runStage('fault');

    recoveryStartedAt = performance.now();

    await clearOwnedFault();

    await runStage('recovery');

  } catch (error) {
    failure = error.message;

    console.error(failure);

    event('experiment_error', {
      error: failure,
    });

  } finally {
    try {
      await clearOwnedFault();

    } catch (error) {
      failure = failure || error.message;

      event('cleanup_failed', {
        error: error.message,
      });

      console.error(
        'Cleanup failed. Automatic fault expiration remains the fallback.'
      );
    }

    if (activationUncertain) {
      failure = failure || 'Fault activation outcome uncertain';

      event('activation_uncertain');

      console.error(
        'Activation outcome uncertain. Inspect fault status; automatic expiration remains the fallback.'
      );
    }

    const endedAt = timestamp();

    const summary = summarize();

    const passed =
      !failure &&
      !interrupted &&
      cleanupVerified &&
      summary.every(stage =>
        stage.completed &&
        stage.requests > 0 &&
        stage.matchRate === 1
      );

    writeJson('summary.json', {
      experimentId,
      startedAt,
      endedAt,
      status: interrupted
        ? 'interrupted'
        : passed
          ? 'passed'
          : 'failed',
      passed,
      failure,
      cleanupVerified,
      activationUncertain,
      recoveryTimeMs,
      stages,
      summary,
    });

    console.table(summary.map(row => ({
      ...row,
      statuses: JSON.stringify(row.statuses),
    })));

    // Allow the final Prometheus scrape to arrive.
    if (!interrupted) {
      await sleep(6000);
    }

    await collectPrometheus(startedAt, endedAt);

    process.removeListener('SIGINT', handleInterrupt);
    process.removeListener('SIGTERM', handleInterrupt);

    console.log(`\nEvidence saved to: ${outputDir}`);
    console.log(`Experiment passed: ${passed}`);

    process.exitCode = interrupted ? 130 : passed ? 0 : 1;
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
