'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

const {
  createCrashExperimentPlan,
  runCrashExperiment,
} = require('../lib/crash-experiment-runner');

function createFixture({
  failStage = null,
  recoveryFails = false,
  crashFails = false,
  earlyRecovery = false,
} = {}) {
  let running = true;
  let stageIndex = 0;
  let finishCrash;

  const events = [];
  const records = [];

  const supervisor = {
    getState() {
      return {
        running,
        status: running
          ? 'healthy'
          : 'stopped',
        pid: running ? 100 : null,
      };
    },

    async waitForHealthy() {
      return {
        healthy: running,
        pid: running ? 100 : null,
      };
    },
  };

  const experimentPlan =
    createCrashExperimentPlan({
      seed: 42,
      rps: 2,
      stageDurationSeconds: 1,
    });

  function controllerFactory({ onEvent }) {
    return {
      async runCrash({ signal }) {
        if (crashFails) {
          return {
            completed: false,
            recovered: false,
          };
        }

        running = false;

        return new Promise(resolve => {
          let finished = false;

          finishCrash = () => {
            if (finished) return;
            finished = true;

            signal.removeEventListener(
              'abort',
              finishCrash
            );

            onEvent({
              type: 'crash_recovery_attempt',
              attempt: 1,
            });

            running = !recoveryFails;

            resolve({
              completed:
                !signal.aborted &&
                !recoveryFails,
              recovered: running,
              actualDowntimeMs: 1000,
            });
          };

          signal.addEventListener(
            'abort',
            finishCrash,
            { once: true }
          );

          onEvent({
            type: 'crash_downtime_started',
          });

          if (signal.aborted) {
            finishCrash();
          }
        });
      },
    };
  }

  async function executor({
    plan,
    onResult,
    signal,
  }) {
    const stage = [
      'normal',
      'fault',
      'recovery',
    ][stageIndex++];

    if (stage === failStage) {
      throw new Error('Workload failed');
    }

    const results = plan.requests.map(
      request => ({
        requestId: request.requestId,
        operation: request.operation,
        outcome: 'response',
        statusCode: running
          ? request.operation === 'create_order'
            ? 201
            : 200
          : 502,
        latencyMs: 10,
      })
    );

    for (const result of results) {
      onResult(result);
    }

    if (stage === 'fault') {
      if (earlyRecovery) {
        finishCrash();
      } else {
        setImmediate(() => finishCrash());
      }
    }

    return {
      plannedRequests: plan.totalRequests,
      recordedRequests: results.length,
      dispatchedRequests: results.length,
      interrupted: signal.aborted,
      outcomeCounts: {
        response: results.length,
      },
      statusCounts: {},
      results,
    };
  }

  function run(overrides = {}) {
    return runCrashExperiment({
      experimentPlan,
      supervisor,
      gatewayClient: {
        async executeRequest() {},
      },
      executor,
      controllerFactory,
      onEvent: event => events.push(event),
      onResult: result => records.push(result),
      ...overrides,
    });
  }

  return {
    run,
    events,
    records,
    supervisor,
    experimentPlan,
  };
}

test('creates the default crash experiment plan', () => {
  const plan = createCrashExperimentPlan();

  assert.equal(plan.faultType, 'process_crash');
  assert.equal(plan.totalPlannedRequests, 360);
  assert.equal(plan.downtimeMs, 75000);
});

test('creates deterministic workload plans', () => {
  assert.deepEqual(
    createCrashExperimentPlan(),
    createCrashExperimentPlan()
  );
});

test('rejects excessive stage durations', () => {
  assert.throws(
    () => createCrashExperimentPlan({
      stageDurationSeconds: 76,
    }),
    /Invalid stage duration/
  );
});

test('rejects invalid stage durations', () => {
  assert.throws(
    () => createCrashExperimentPlan({
      stageDurationSeconds: 0,
    }),
    /Invalid stage duration/
  );
});

test('calculates inventory demand for all stages', () => {
  const plan = createCrashExperimentPlan();

  for (const [product, quantity] of
    Object.entries(plan.workload.inventoryDemand)) {
    assert.equal(
      plan.inventoryDemand[product],
      quantity * 3
    );
  }
});

test('executes normal fault and recovery stages', async () => {
  const fixture = createFixture();
  const result = await fixture.run();

  assert.equal(result.completed, true);

  assert.deepEqual(
    Object.keys(result.stages),
    ['normal', 'fault', 'recovery']
  );
});

test('records every planned request', async () => {
  const fixture = createFixture();
  const result = await fixture.run();

  assert.equal(result.recordedRequests, 6);
  assert.equal(fixture.records.length, 6);
});

test('assigns unique stage request identifiers', async () => {
  const fixture = createFixture();

  await fixture.run();

  const identifiers = fixture.records.map(
    record => record.experimentRequestId
  );

  assert.equal(
    new Set(identifiers).size,
    identifiers.length
  );
});

test('records failures during process downtime', async () => {
  const fixture = createFixture();

  await fixture.run();

  const faultRecords = fixture.records.filter(
    record => record.stage === 'fault'
  );

  assert.ok(faultRecords.length > 0);

  assert.ok(
    faultRecords.every(
      record => record.statusCode === 502
    )
  );
});

test('verifies the fault window', async () => {
  const result =
    await createFixture().run();

  assert.equal(
    result.faultWindowVerified,
    true
  );
});

test('restores the supervised process', async () => {
  const fixture = createFixture();

  const result = await fixture.run();

  assert.equal(result.crash.recovered, true);

  assert.equal(
    fixture.supervisor.getState().running,
    true
  );
});

test('rejects modified experiment plans', async () => {
  const fixture = createFixture();

  const plan = structuredClone(
    fixture.experimentPlan
  );

  plan.downtimeMs = 999999;

  await assert.rejects(
    fixture.run({ experimentPlan: plan }),
    /Invalid experiment plan/
  );
});

test('does not crash after normal workload failure', async () => {
  const fixture = createFixture({
    failStage: 'normal',
  });

  const result = await fixture.run();

  assert.equal(result.completed, false);
  assert.equal(result.crash, null);

  assert.equal(
    fixture.supervisor.getState().running,
    true
  );
});

test('recovers after fault workload failure', async () => {
  const fixture = createFixture({
    failStage: 'fault',
  });

  const result = await fixture.run();

  assert.equal(result.completed, false);
  assert.equal(result.crash.recovered, true);
});

test('rejects unsuccessful process termination', async () => {
  const result = await createFixture({
    crashFails: true,
  }).run();

  assert.equal(result.completed, false);
  assert.equal(result.faultWindowVerified, false);
});

test('records unsuccessful recovery', async () => {
  const result = await createFixture({
    recoveryFails: true,
  }).run();

  assert.equal(result.completed, false);
  assert.equal(result.crash.recovered, false);
});

test('rejects premature process recovery', async () => {
  const result = await createFixture({
    earlyRecovery: true,
  }).run();

  assert.equal(result.completed, false);
  assert.equal(result.faultWindowVerified, false);
});

test('recovers after evidence recording failure', async () => {
  const fixture = createFixture();

  const result = await fixture.run({
    onResult(record) {
      if (record.stage === 'fault') {
        throw new Error('Evidence write failed');
      }
    },
  });

  assert.equal(result.completed, false);
  assert.equal(result.crash.recovered, true);

  assert.equal(
    result.evidenceFailure,
    'Evidence write failed'
  );
});

test('rejects pre-cancelled experiments', async () => {
  const abort = new AbortController();

  abort.abort();

  await assert.rejects(
    createFixture().run({
      signal: abort.signal,
    })
  );
});

test('records experiment lifecycle events', async () => {
  const fixture = createFixture();

  await fixture.run();

  const types = fixture.events.map(
    event => event.type
  );

  assert.ok(types.includes('experiment_started'));
  assert.ok(types.includes('crash_downtime_started'));
  assert.ok(types.includes('experiment_finished'));

  assert.equal(
    types.filter(
      type => type === 'stage_started'
    ).length,
    3
  );
});