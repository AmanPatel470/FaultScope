'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  createExperimentPlan,
  runExperiment,
  summarizeStage,
} = require('../lib/experiment-runner');

function makePlan(overrides = {}) {
  return createExperimentPlan({
    seed: 42,
    rps: 2,
    stageDurationSeconds: 1,
    faultType: 'latency',
    delayMs: 500,
    ...overrides,
  });
}

function setup() {
  let activeFault = null;
  let clearCount = 0;
  let stageCount = 0;

  const events = [];
  const records = [];

  const faultClient = {
    async status() {
      return {
        enabled: true,
        activeFault,
      };
    },

    async activate(fault) {
      activeFault = {
        ...fault,
        startedAt: 1000,
        expiresAt: 1000 + fault.durationMs,
      };

      return { ...activeFault };
    },

    async clear() {
      clearCount++;
      activeFault = null;

      return {
        cleanupVerified: true,
        alreadyInactive: false,
      };
    },

    getState() {
      return {
        ownedFault: activeFault,
        activationUncertain: false,
      };
    },
  };

  const gatewayClient = {
    async executeRequest() {
      return {
        statusCode: 201,
      };
    },
  };

  async function executor({
    plan,
    onResult,
  }) {
    stageCount++;

    const results = plan.requests.map(request => ({
      requestId: request.requestId,
      operation: request.operation,
      outcome: 'response',
      statusCode: activeFault ? 502 : 201,
      latencyMs: activeFault ? 500 : 10,
    }));

    for (const result of results) {
      onResult(result);
    }

    return {
      planHash: plan.planHash,
      plannedRequests: plan.totalRequests,
      recordedRequests: results.length,
      dispatchedRequests: results.length,
      interrupted: false,
      results,
    };
  }

  const options = {
    experimentPlan: makePlan(),
    faultClient,
    gatewayClient,
    executor,
    onEvent: event => events.push(event),
    onResult: result => records.push(result),
  };

  return {
    options,
    events,
    records,
    getClearCount: () => clearCount,
    getStageCount: () => stageCount,
    getActiveFault: () => activeFault,
    setActiveFault: fault => {
      activeFault = fault;
    },
  };
}

test('creates all three experiment stages', () => {
  const plan = makePlan();

  assert.deepEqual(plan.stages, [
    'normal',
    'fault',
    'recovery',
  ]);
});

test('uses deterministic workload plans', () => {
  assert.deepEqual(makePlan(), makePlan());
});

test('calculates total planned requests', () => {
  const plan = makePlan();

  assert.equal(plan.totalPlannedRequests, 6);
});

test('calculates inventory demand for all stages', () => {
  const plan = makePlan();

  for (const [productId, quantity] of
    Object.entries(plan.workload.inventoryDemand)) {
    assert.equal(
      plan.inventoryDemand[productId],
      quantity * 3
    );
  }
});

test('adds a bounded fault duration buffer', () => {
  const plan = makePlan({
    stageDurationSeconds: 60,
  });

  assert.equal(plan.fault.durationMs, 80000);
});

test('rejects excessive stage durations', () => {
  assert.throws(
    () => makePlan({
      stageDurationSeconds: 91,
    }),
    /Invalid stage duration/
  );
});

test('rejects unsupported fault types', () => {
  assert.throws(
    () => makePlan({
      faultType: 'unknown',
    }),
    /Unsupported experiment fault/
  );
});

test('rejects invalid artificial delays', () => {
  assert.throws(
    () => makePlan({
      delayMs: 10001,
    }),
    /Invalid experiment delay/
  );
});

test('supports timeout experiments', () => {
  const plan = makePlan({
    faultType: 'timeout',
    delayMs: 3000,
  });

  assert.equal(plan.fault.type, 'timeout');
  assert.equal(plan.fault.delayMs, 3000);
});

test('supports HTTP 500 experiments', () => {
  const plan = makePlan({
    faultType: 'http_500',
    delayMs: 0,
  });

  assert.equal(plan.fault.type, 'http_500');
});

test('rejects delays for HTTP 500 experiments', () => {
  assert.throws(
    () => makePlan({
      faultType: 'http_500',
      delayMs: 500,
    }),
    /cannot specify a delay/
  );
});

test('executes normal fault and recovery stages', async () => {
  const context = setup();

  const result = await runExperiment(
    context.options
  );

  assert.equal(result.completed, true);
  assert.equal(result.cleanupVerified, true);
  assert.equal(result.faultWindowVerified, true);

  assert.deepEqual(
    result.stages.map(stage => stage.stage),
    ['normal', 'fault', 'recovery']
  );

  assert.equal(context.getStageCount(), 3);
});

test('records every planned request', async () => {
  const context = setup();

  const result = await runExperiment(
    context.options
  );

  assert.equal(result.recordedRequests, 6);
  assert.equal(context.records.length, 6);
});

test('assigns unique experiment request identifiers', async () => {
  const context = setup();

  await runExperiment(context.options);

  const identifiers = context.records.map(
    result => result.experimentRequestId
  );

  assert.equal(
    new Set(identifiers).size,
    identifiers.length
  );
});

test('labels all request outcomes by stage', async () => {
  const context = setup();

  await runExperiment(context.options);

  assert.deepEqual(
    context.records.map(result => result.stage),
    [
      'normal',
      'normal',
      'fault',
      'fault',
      'recovery',
      'recovery',
    ]
  );
});

test('records fault activation and cleanup events', async () => {
  const context = setup();

  await runExperiment(context.options);

  const types = context.events.map(
    event => event.type
  );

  assert.ok(types.includes('fault_activated'));
  assert.ok(types.includes('fault_cleared'));
  assert.ok(types.includes('experiment_finished'));
});

test('measures first successful recovery order', async () => {
  const context = setup();

  const result = await runExperiment(
    context.options
  );

  assert.ok(Number.isFinite(result.recoveryTimeMs));
  assert.ok(result.recoveryTimeMs >= 0);
  assert.ok(result.recoveryObservedAt);
});

test('clears the active fault after execution', async () => {
  const context = setup();

  await runExperiment(context.options);

  assert.equal(context.getClearCount(), 1);
  assert.equal(context.getActiveFault(), null);
});

test('rejects modified experiment plans', async () => {
  const context = setup();

  context.options.experimentPlan.fault.durationMs = 999;

  await assert.rejects(
    runExperiment(context.options),
    /integrity validation/
  );
});

test('does not overwrite an existing fault', async () => {
  const context = setup();

  context.setActiveFault({
    type: 'latency',
  });

  const result = await runExperiment(
    context.options
  );

  assert.equal(result.completed, false);
  assert.equal(context.getClearCount(), 0);
  assert.equal(context.getStageCount(), 0);
});

test('cleans up after fault stage failure', async () => {
  const context = setup();

  const original = context.options.executor;

  let count = 0;

  context.options.executor = async options => {
    count++;

    if (count === 2) {
      throw new Error('Workload execution failed');
    }

    return original(options);
  };

  const result = await runExperiment(
    context.options
  );

  assert.equal(result.completed, false);
  assert.equal(result.cleanupVerified, true);
  assert.equal(context.getActiveFault(), null);
});

test('cleans up after evidence recording failure', async () => {
  const context = setup();

  context.options.onResult = result => {
    if (result.stage === 'fault') {
      throw new Error('Evidence write failed');
    }
  };

  const result = await runExperiment(
    context.options
  );

  assert.equal(result.completed, false);
  assert.equal(result.cleanupVerified, true);
  assert.equal(context.getActiveFault(), null);
});

test('invalidates a run when the fault expires early', async () => {
  const context = setup();

  const original = context.options.executor;

  let count = 0;

  context.options.executor = async options => {
    count++;

    const result = await original(options);

    if (count === 2) {
      context.setActiveFault(null);
    }

    return result;
  };

  const result = await runExperiment(
    context.options
  );

  assert.equal(result.completed, false);
  assert.equal(result.faultWindowVerified, false);
  assert.equal(result.cleanupVerified, true);
});

test('records cleanup failures', async () => {
  const context = setup();

  context.options.faultClient.clear = async () => {
    throw new Error('Cleanup unavailable');
  };

  const result = await runExperiment(
    context.options
  );

  assert.equal(result.completed, false);
  assert.equal(result.cleanupVerified, false);
  assert.equal(
    result.cleanupFailure,
    'Cleanup unavailable'
  );
});

test('does not execute a pre-cancelled experiment', async () => {
  const context = setup();

  const controller = new AbortController();

  controller.abort();

  context.options.signal = controller.signal;

  const result = await runExperiment(
    context.options
  );

  assert.equal(result.completed, false);
  assert.equal(result.interrupted, true);
  assert.equal(context.getStageCount(), 0);
});

test('cleans up when cancelled during the fault stage', async () => {
  const context = setup();

  const controller = new AbortController();

  context.options.signal = controller.signal;

  const original = context.options.executor;

  let count = 0;

  context.options.executor = async options => {
    count++;

    if (count === 2) {
      controller.abort();
    }

    return original(options);
  };

  const result = await runExperiment(
    context.options
  );

  assert.equal(result.completed, false);
  assert.equal(result.interrupted, true);
  assert.equal(result.cleanupVerified, true);
  assert.equal(context.getActiveFault(), null);
});

test('summarizes HTTP success and latency correctly', () => {
  const summary = summarizeStage({
    plannedRequests: 3,
    recordedRequests: 3,
    results: [
      {
        operation: 'create_order',
        outcome: 'response',
        statusCode: 201,
        latencyMs: 10,
      },
      {
        operation: 'create_order',
        outcome: 'response',
        statusCode: 502,
        latencyMs: 100,
      },
      {
        operation: 'get_order',
        outcome: 'skipped',
        statusCode: null,
        latencyMs: null,
      },
    ],
  });

  assert.equal(summary.successfulResponses, 1);
  assert.equal(summary.successfulOrders, 1);
  assert.equal(summary.plannedOrderCreations, 2);
  assert.equal(summary.plannedSuccessRate, 1 / 3);
  assert.equal(summary.responseLatency.count, 2);
  assert.equal(summary.responseLatency.meanMs, 55);
  assert.equal(summary.responseLatency.p95Ms, 100);
});

test('handles stages without HTTP responses', () => {
  const summary = summarizeStage({
    plannedRequests: 1,
    recordedRequests: 1,
    results: [
      {
        operation: 'create_order',
        outcome: 'timeout',
        statusCode: null,
        latencyMs: 10000,
      },
    ],
  });

  assert.equal(summary.successfulResponses, 0);
  assert.equal(summary.responseLatency.count, 0);
  assert.equal(summary.responseLatency.meanMs, null);
  assert.equal(summary.responseLatency.p95Ms, null);
});