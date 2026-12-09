'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { setTimeout: sleep } = require(
  'node:timers/promises'
);

const {
  LIMITS,
  validateHealthUrl,
  createProcessSupervisor,
} = require('../lib/process-supervisor');

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = http.createServer();

    server.once('error', reject);

    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;

      server.close(error => {
        if (error) {
          reject(error);
        } else {
          resolve(port);
        }
      });
    });
  });
}

function createOptions(overrides = {}) {
  return {
    name: 'isolated-test-service',
    cwd: process.cwd(),
    args: ['-e', 'setInterval(() => {}, 1000)'],
    healthUrl: 'http://127.0.0.1:1/health',
    startupTimeoutMs: 3000,
    shutdownTimeoutMs: 3000,
    healthIntervalMs: 50,
    healthRequestTimeoutMs: 200,
    ...overrides,
  };
}

async function createFixture(t, overrides = {}) {
  const port = await getFreePort();
  const events = [];

  const script = `
    const http = require('node:http');

    const server = http.createServer((req, res) => {
      res.writeHead(200, {
        'Content-Type': 'application/json'
      });

      res.end(JSON.stringify({
        status: 'ok',
        pid: process.pid,
        nodeEnv: process.env.NODE_ENV,
        chaosEnabled: process.env.CHAOS_ENABLED,
        hasChaosToken: Boolean(
          process.env.CHAOS_CONTROL_TOKEN
        )
      }));
    });

    server.listen(${port}, '127.0.0.1');
  `;

  const healthUrl =
    'http://127.0.0.1:' + port + '/health';

  const supervisor = createProcessSupervisor(
    createOptions({
      args: ['-e', script],
      healthUrl,
      onEvent: event => events.push(event),
      ...overrides,
    })
  );

  t.after(async () => {
    await supervisor.stop();
  });

  return {
    supervisor,
    healthUrl,
    events,
  };
}

test('defines bounded process timeouts', () => {
  assert.equal(LIMITS.maxStartupTimeoutMs, 30000);
  assert.equal(LIMITS.maxShutdownTimeoutMs, 10000);
});

test('accepts local health endpoints', () => {
  assert.equal(
    validateHealthUrl(
      'http://127.0.0.1:3003/health'
    ),
    'http://127.0.0.1:3003/health'
  );
});

test('rejects external health endpoints', () => {
  assert.throws(() => {
    validateHealthUrl(
      'http://example.com/health'
    );
  }, /local HTTP/);
});

test('rejects embedded URL credentials', () => {
  assert.throws(() => {
    validateHealthUrl(
      'http://user:pass@127.0.0.1/health'
    );
  }, /local HTTP/);
});

test('rejects unsupported health protocols', () => {
  assert.throws(() => {
    validateHealthUrl(
      'https://127.0.0.1/health'
    );
  }, /local HTTP/);
});

test('requires a process name', () => {
  assert.throws(() => {
    createProcessSupervisor(
      createOptions({ name: '' })
    );
  }, /name/);
});

test('requires an absolute working directory', () => {
  assert.throws(() => {
    createProcessSupervisor(
      createOptions({ cwd: './relative' })
    );
  }, /working directory/);
});

test('requires valid process arguments', () => {
  assert.throws(() => {
    createProcessSupervisor(
      createOptions({ args: [] })
    );
  }, /arguments/);
});

test('rejects watch mode', () => {
  assert.throws(() => {
    createProcessSupervisor(
      createOptions({
        args: ['--watch', 'server.js'],
      })
    );
  }, /Watch mode/);
});

test('rejects excessive startup timeouts', () => {
  assert.throws(() => {
    createProcessSupervisor(
      createOptions({
        startupTimeoutMs: 60000,
      })
    );
  }, /startup timeout/);
});

test('rejects excessive shutdown timeouts', () => {
  assert.throws(() => {
    createProcessSupervisor(
      createOptions({
        shutdownTimeoutMs: 60000,
      })
    );
  }, /shutdown timeout/);
});

test('rejects invalid health intervals', () => {
  assert.throws(() => {
    createProcessSupervisor(
      createOptions({
        healthIntervalMs: 1,
      })
    );
  }, /health interval/);
});

test('initial state is stopped', () => {
  const supervisor = createProcessSupervisor(
    createOptions()
  );

  const state = supervisor.getState();

  assert.equal(state.status, 'stopped');
  assert.equal(state.running, false);
  assert.equal(state.pid, null);
  assert.equal(state.startCount, 0);
});

test('stopping an inactive process is safe', async () => {
  const supervisor = createProcessSupervisor(
    createOptions()
  );

  const result = await supervisor.stop();

  assert.equal(result.stopped, true);
  assert.equal(result.alreadyStopped, true);
});

test('cannot crash an inactive process', async () => {
  const supervisor = createProcessSupervisor(
    createOptions()
  );

  await assert.rejects(
    supervisor.crash(),
    /not running/
  );
});

test('starts an actual isolated process', async t => {
  const { supervisor } = await createFixture(t);

  const result = await supervisor.start();

  assert.equal(result.healthy, true);
  assert.ok(result.pid > 0);
  assert.equal(
    supervisor.getState().status,
    'healthy'
  );
  assert.equal(
    supervisor.getState().startCount,
    1
  );
});

test('health endpoint belongs to the child process', async t => {
  const {
    supervisor,
    healthUrl,
  } = await createFixture(t);

  const result = await supervisor.start();

  const response = await fetch(healthUrl);
  const data = await response.json();

  assert.equal(data.pid, result.pid);
  assert.equal(data.status, 'ok');
});

test('rejects duplicate process starts', async t => {
  const { supervisor } = await createFixture(t);

  await supervisor.start();

  await assert.rejects(
    supervisor.start(),
    /already has an owned process/
  );
});

test('rejects restart while process is running', async t => {
  const { supervisor } = await createFixture(t);

  await supervisor.start();

  await assert.rejects(
    supervisor.restart(),
    /requires a stopped process/
  );
});

test('crashes the owned process', async t => {
  const { supervisor } = await createFixture(t);

  await supervisor.start();

  const result = await supervisor.crash();

  assert.equal(result.stopped, true);
  assert.equal(
    supervisor.getState().running,
    false
  );
  assert.equal(
    supervisor.getState().crashCount,
    1
  );
});

test('health endpoint becomes unavailable after crash', async t => {
  const {
    supervisor,
    healthUrl,
  } = await createFixture(t);

  await supervisor.start();
  await supervisor.crash();

  await assert.rejects(
    fetch(healthUrl, {
      signal: AbortSignal.timeout(1000),
    })
  );
});

test('restarts a crashed process', async t => {
  const { supervisor } = await createFixture(t);

  await supervisor.start();
  await supervisor.crash();

  const result = await supervisor.restart();

  assert.equal(result.healthy, true);
  assert.ok(result.recoveryTimeMs >= 0);

  const state = supervisor.getState();

  assert.equal(state.generation, 2);
  assert.equal(state.startCount, 2);
  assert.equal(state.crashCount, 1);
  assert.equal(state.restartCount, 1);
});

test('restores the health endpoint after restart', async t => {
  const {
    supervisor,
    healthUrl,
  } = await createFixture(t);

  await supervisor.start();
  await supervisor.crash();
  await supervisor.restart();

  const response = await fetch(healthUrl);

  assert.equal(response.status, 200);
});

test('records process lifecycle events', async t => {
  const {
    supervisor,
    events,
  } = await createFixture(t);

  await supervisor.start();
  await supervisor.crash();
  await supervisor.restart();

  const types = events.map(event => event.type);

  for (const expected of [
    'process_started',
    'process_healthy',
    'process_termination_started',
    'process_exited',
    'controlled_crash_completed',
    'process_restart_started',
    'process_restart_completed',
  ]) {
    assert.ok(types.includes(expected));
  }
});

test('stops the owned process safely', async t => {
  const { supervisor } = await createFixture(t);

  await supervisor.start();

  const result = await supervisor.stop();

  assert.equal(result.stopped, true);
  assert.equal(
    supervisor.getState().pid,
    null
  );
});

test('forces development mode and disables HTTP chaos', async t => {
  const {
    supervisor,
    healthUrl,
  } = await createFixture(t, {
    env: {
      NODE_ENV: 'production',
      CHAOS_ENABLED: 'true',
      CHAOS_CONTROL_TOKEN: 'test-token',
    },
  });

  await supervisor.start();

  const response = await fetch(healthUrl);
  const data = await response.json();

  assert.equal(data.nodeEnv, 'development');
  assert.equal(data.chaosEnabled, 'false');
  assert.equal(data.hasChaosToken, false);
});

test('rejects concurrent lifecycle operations', async t => {
  const { supervisor } = await createFixture(t);

  const starting = supervisor.start();

  await assert.rejects(
    supervisor.start(),
    /operation is in progress/
  );

  await starting;
});

test('supports cancellation before startup', async () => {
  const supervisor = createProcessSupervisor(
    createOptions()
  );

  const controller = new AbortController();

  controller.abort();

  await assert.rejects(
    supervisor.start({
      signal: controller.signal,
    })
  );

  assert.equal(
    supervisor.getState().startCount,
    0
  );
});

test('cleans up when health verification fails', async t => {
  const port = await getFreePort();

  const supervisor = createProcessSupervisor(
    createOptions({
      healthUrl:
        'http://127.0.0.1:' + port + '/health',
      startupTimeoutMs: 300,
    })
  );

  t.after(() => supervisor.stop());

  await assert.rejects(
    supervisor.start(),
    /health verification timed out/
  );

  assert.equal(
    supervisor.getState().running,
    false
  );
});

test('detects a process that exits during startup', async t => {
  const port = await getFreePort();

  const supervisor = createProcessSupervisor(
    createOptions({
      args: ['-e', 'process.exit(7)'],
      healthUrl:
        'http://127.0.0.1:' + port + '/health',
    })
  );

  t.after(() => supervisor.stop());

  await assert.rejects(
    supervisor.start(),
    /exited before becoming healthy/
  );

  assert.equal(
    supervisor.getState().running,
    false
  );
});

test('refuses to start over a healthy existing service', async t => {
  const {
    supervisor,
    healthUrl,
  } = await createFixture(t);

  await supervisor.start();

  const second = createProcessSupervisor(
    createOptions({ healthUrl })
  );

  t.after(() => second.stop());

  await assert.rejects(
    second.start(),
    /already occupied/
  );

  assert.equal(
    supervisor.getState().running,
    true
  );

  assert.equal(
    second.getState().startCount,
    0
  );
});

test('returned state cannot mutate supervisor counters', () => {
  const supervisor = createProcessSupervisor(
    createOptions()
  );

  const state = supervisor.getState();

  state.startCount = 100;
  state.running = true;

  assert.equal(
    supervisor.getState().startCount,
    0
  );

  assert.equal(
    supervisor.getState().running,
    false
  );
});

test('records event callback failures without preventing cleanup', async t => {
  const { supervisor } = await createFixture(t, {
    onEvent() {
      throw new Error('Evidence write failed');
    },
  });

  await supervisor.start();
  await supervisor.crash();

  const state = supervisor.getState();

  assert.equal(state.running, false);

  assert.equal(
    state.eventFailure,
    'Evidence write failed'
  );
});

test('records unexpected process exit', async t => {
  const port = await getFreePort();

  const supervisor = createProcessSupervisor(
    createOptions({
      args: [
        '-e',
        `
          const http = require('node:http');

          http.createServer((req, res) => {
            res.end(JSON.stringify({
              status: 'ok'
            }));
          }).listen(${port}, '127.0.0.1');

          setTimeout(() => process.exit(9), 1000);
        `,
      ],
      healthUrl:
        'http://127.0.0.1:' + port + '/health',
    })
  );

  t.after(() => supervisor.stop());

  await supervisor.start();

  const deadline = Date.now() + 3000;

  while (
    supervisor.getState().status !== 'stopped' &&
    Date.now() < deadline
  ) {
    await sleep(50);
  }

  const state = supervisor.getState();

  assert.equal(state.running, false);
  assert.equal(state.lastExitCode, 9);
});