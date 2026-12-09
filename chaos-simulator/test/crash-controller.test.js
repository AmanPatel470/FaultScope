'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

const {
  LIMITS,
  createCrashController,
} = require('../lib/crash-controller');

function createFixture({
  restartFailures = 0,
  crashFails = false,
  initiallyRunning = true,
  healthFails = false,
  crashLeavesRunning = false,
} = {}) {
  let running = initiallyRunning;
  let pid = 100;
  let crashes = 0;
  let restarts = 0;
  let stops = 0;

  const events = [];

  const supervisor = {
    getState() {
      return {
        running,
        pid: running ? pid : null,
        status: running ? 'healthy' : 'stopped',
      };
    },

    async waitForHealthy() {
      if (!running || healthFails) {
        throw new Error('Service is unhealthy');
      }

      return {
        healthy: true,
        pid,
      };
    },

    async crash() {
      crashes++;

      if (!crashLeavesRunning) {
        running = false;
      }

      if (crashFails) {
        throw new Error('Crash operation failed');
      }

      return {
        stopped: true,
        pid,
      };
    },

    async restart() {
      restarts++;

      if (restarts <= restartFailures) {
        throw new Error('Restart failed');
      }

      running = true;
      pid++;

      return {
        healthy: true,
        pid,
      };
    },

    async stop() {
      stops++;
      running = false;

      return {
        stopped: true,
      };
    },
  };

  function createController(overrides = {}) {
    return createCrashController({
      supervisor,
      retryDelayMs: 0,
      onEvent: event => events.push(event),
      ...overrides,
    });
  }

  return {
    supervisor,
    events,
    createController,

    counters() {
      return {
        crashes,
        restarts,
        stops,
      };
    },
  };
}

test('defines bounded downtime and restart limits', () => {
  assert.equal(LIMITS.maxDowntimeMs, 90000);
  assert.equal(LIMITS.maxRestartAttempts, 3);
});

test('rejects invalid process supervisors', () => {
  assert.throws(
    () => createCrashController({}),
    /Invalid process supervisor/
  );
});

test('rejects excessive restart attempts', () => {
  const fixture = createFixture();

  assert.throws(
    () => fixture.createController({
      maxRestartAttempts: 4,
    }),
    /restart attempts/
  );
});

test('rejects invalid retry delays', () => {
  const fixture = createFixture();

  assert.throws(
    () => fixture.createController({
      retryDelayMs: -1,
    }),
    /retry delay/
  );
});

test('rejects excessive downtime', async () => {
  const controller =
    createFixture().createController();

  await assert.rejects(
    controller.runCrash({
      downtimeMs: 100000,
    }),
    /Invalid downtime/
  );
});

test('rejects insufficient downtime', async () => {
  const controller =
    createFixture().createController();

  await assert.rejects(
    controller.runCrash({
      downtimeMs: 10,
    }),
    /Invalid downtime/
  );
});

test('initial controller state is idle', () => {
  const controller =
    createFixture().createController();

  const state = controller.getState();

  assert.equal(state.status, 'idle');
  assert.equal(state.busy, false);
  assert.equal(state.lastResult, null);
});

test('requires a running supervised process', async () => {
  const fixture = createFixture({
    initiallyRunning: false,
  });

  const controller = fixture.createController();

  await assert.rejects(
    controller.runCrash({
      downtimeMs: 100,
    }),
    /running supervised process/
  );
});

test('executes a complete crash and recovery', async () => {
  const fixture = createFixture();
  const controller = fixture.createController();

  const result = await controller.runCrash({
    downtimeMs: 100,
  });

  assert.equal(result.completed, true);
  assert.equal(result.crashConfirmed, true);
  assert.equal(result.recovered, true);

  assert.equal(
    fixture.supervisor.getState().running,
    true
  );

  assert.equal(fixture.counters().crashes, 1);
  assert.equal(fixture.counters().restarts, 1);
});

test('measures intentional downtime', async () => {
  const controller =
    createFixture().createController();

  const result = await controller.runCrash({
    downtimeMs: 100,
  });

  assert.equal(result.requestedDowntimeMs, 100);

  // Allow minor timer scheduling variation.
  assert.ok(result.intentionalDowntimeMs >= 95);

  assert.ok(
    result.actualDowntimeMs >=
    result.intentionalDowntimeMs
  );
});

test('records recovery duration and timestamps', async () => {
  const controller =
    createFixture().createController();

  const result = await controller.runCrash({
    downtimeMs: 100,
  });

  assert.ok(result.recovery.recoveryTimeMs >= 0);
  assert.ok(result.processExitedAt);
  assert.ok(result.recoveryStartedAt);
  assert.ok(result.recoveredAt);

  assert.ok(
    Date.parse(result.recoveredAt) >=
    Date.parse(result.processExitedAt)
  );
});

test('records the complete crash lifecycle', async () => {
  const fixture = createFixture();

  await fixture.createController().runCrash({
    downtimeMs: 100,
  });

  assert.deepEqual(
    fixture.events.map(event => event.type),
    [
      'crash_experiment_started',
      'crash_downtime_started',
      'crash_downtime_finished',
      'crash_recovery_attempt',
      'crash_recovery_succeeded',
      'crash_experiment_finished',
    ]
  );
});

test('retries a failed restart', async () => {
  const fixture = createFixture({
    restartFailures: 1,
  });

  const result =
    await fixture.createController().runCrash({
      downtimeMs: 100,
    });

  assert.equal(result.completed, true);
  assert.equal(result.recovery.attempts, 2);
  assert.equal(result.recovery.errors.length, 1);
  assert.equal(fixture.counters().restarts, 2);
});

test('recovers on the final allowed attempt', async () => {
  const fixture = createFixture({
    restartFailures: 2,
  });

  const result =
    await fixture.createController().runCrash({
      downtimeMs: 100,
    });

  assert.equal(result.recovered, true);
  assert.equal(result.recovery.attempts, 3);
});

test('does not exceed the restart attempt limit', async () => {
  const fixture = createFixture({
    restartFailures: 10,
  });

  const result =
    await fixture.createController().runCrash({
      downtimeMs: 100,
    });

  assert.equal(result.completed, false);
  assert.equal(result.recovered, false);
  assert.equal(result.recovery.attempts, 3);
  assert.equal(fixture.counters().restarts, 3);
});

test('supports a lower configured restart limit', async () => {
  const fixture = createFixture({
    restartFailures: 10,
  });

  const controller = fixture.createController({
    maxRestartAttempts: 2,
  });

  const result = await controller.runCrash({
    downtimeMs: 100,
  });

  assert.equal(result.recovered, false);
  assert.equal(result.recovery.attempts, 2);
});

test('recovers after cancellation during downtime', async () => {
  const fixture = createFixture();
  const abort = new AbortController();

  const controller = fixture.createController({
    onEvent(event) {
      if (event.type === 'crash_downtime_started') {
        abort.abort();
      }
    },
  });

  const result = await controller.runCrash({
    downtimeMs: 60000,
    signal: abort.signal,
  });

  assert.equal(result.completed, false);
  assert.equal(result.interrupted, true);
  assert.equal(result.recovered, true);
  assert.equal(fixture.counters().restarts, 1);

  assert.ok(result.intentionalDowntimeMs < 60000);
});

test('does not crash a pre-cancelled experiment', async () => {
  const fixture = createFixture();
  const abort = new AbortController();

  abort.abort();

  await assert.rejects(
    fixture.createController().runCrash({
      downtimeMs: 100,
      signal: abort.signal,
    })
  );

  assert.equal(fixture.counters().crashes, 0);
});

test('rejects concurrent crash experiments', async () => {
  const controller =
    createFixture().createController();

  const first = controller.runCrash({
    downtimeMs: 100,
  });

  await assert.rejects(
    controller.runCrash({
      downtimeMs: 100,
    }),
    /experiment is in progress/
  );

  await first;
});

test('attempts recovery after uncertain termination', async () => {
  const fixture = createFixture({
    crashFails: true,
  });

  const result =
    await fixture.createController().runCrash({
      downtimeMs: 100,
    });

  assert.equal(result.completed, false);
  assert.equal(result.crashAttempted, true);
  assert.equal(result.crashConfirmed, false);
  assert.equal(result.recovered, true);
  assert.equal(result.actualDowntimeMs, null);
});

test('does not crash an unhealthy process', async () => {
  const fixture = createFixture({
    healthFails: true,
  });

  const result =
    await fixture.createController().runCrash({
      downtimeMs: 100,
    });

  assert.equal(result.completed, false);
  assert.equal(result.crashAttempted, false);
  assert.equal(fixture.counters().crashes, 0);
  assert.equal(fixture.counters().restarts, 0);
});

test('rejects unverified process termination', async () => {
  const fixture = createFixture({
    crashLeavesRunning: true,
  });

  const result =
    await fixture.createController().runCrash({
      downtimeMs: 100,
    });

  assert.equal(result.completed, false);
  assert.equal(result.crashConfirmed, false);
  assert.equal(result.recovered, true);
  assert.equal(fixture.counters().restarts, 0);
});

test('recovers despite evidence callback failure', async () => {
  const fixture = createFixture();

  const controller = fixture.createController({
    onEvent(event) {
      if (event.type === 'crash_downtime_started') {
        throw new Error('Evidence write failed');
      }
    },
  });

  const result = await controller.runCrash({
    downtimeMs: 100,
  });

  assert.equal(result.completed, false);
  assert.equal(result.recovered, true);

  assert.equal(
    result.eventFailure,
    'Evidence write failed'
  );
});

test('returns independent result and state objects', async () => {
  const controller =
    createFixture().createController();

  const result = await controller.runCrash({
    downtimeMs: 100,
  });

  result.recovered = false;
  result.recovery.attempts = 99;

  const state = controller.getState();

  assert.equal(state.lastResult.recovered, true);
  assert.equal(state.lastResult.recovery.attempts, 1);

  state.lastResult.recovered = false;

  assert.equal(
    controller.getState().lastResult.recovered,
    true
  );
});

test('releases the controller after recovery failure', async () => {
  const fixture = createFixture({
    restartFailures: 10,
  });

  const controller = fixture.createController();

  await controller.runCrash({
    downtimeMs: 100,
  });

  assert.equal(controller.getState().busy, false);
  assert.equal(controller.getState().status, 'failed');
});