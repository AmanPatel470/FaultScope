'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  createFaultClient,
} = require('../lib/fault-client');

const TOKEN = 'a'.repeat(32);

const configuration = {
  type: 'latency',
  durationMs: 70000,
  delayMs: 500,
};

function createMockServer() {
  let activeFault = null;
  let activationCount = 0;

  const calls = [];

  function json(body, status = 200) {
    return new Response(
      JSON.stringify(body),
      {
        status,
        headers: {
          'content-type': 'application/json',
        },
      }
    );
  }

  async function fetchImpl(url, options) {
    calls.push({ url, options });

    if (url.endsWith('/status')) {
      return json({
        enabled: true,
        activeFault,
      });
    }

    if (url.endsWith('/activate')) {
      if (activeFault) {
        return json({}, 409);
      }

      const body = JSON.parse(options.body);

      activationCount++;

      activeFault = {
        ...body,
        startedAt: activationCount * 1000,
        expiresAt:
          activationCount * 1000 + body.durationMs,
      };

      return json({ activeFault }, 201);
    }

    if (url.endsWith('/clear')) {
      activeFault = null;

      return json({
        enabled: true,
        activeFault: null,
      });
    }

    return json({}, 404);
  }

  return {
    fetchImpl,
    calls,
    setActiveFault(value) {
      activeFault = value;
    },
    getActiveFault() {
      return activeFault;
    },
  };
}

function setup() {
  const server = createMockServer();

  const client = createFaultClient({
    token: TOKEN,
    fetchImpl: server.fetchImpl,
  });

  return { server, client };
}

test('rejects missing control tokens', () => {
  assert.throws(
    () => createFaultClient(),
    /valid chaos control token/
  );
});

test('rejects short control tokens', () => {
  assert.throws(
    () => createFaultClient({ token: 'short' }),
    /valid chaos control token/
  );
});

test('reads initial fault status', async () => {
  const { client } = setup();

  assert.deepEqual(await client.status(), {
    enabled: true,
    activeFault: null,
  });
});

test('uses local authenticated requests', async () => {
  const { server, client } = setup();

  await client.status();

  const call = server.calls[0];

  assert.equal(
    call.url,
    'http://127.0.0.1:3003/internal/chaos/status'
  );

  assert.equal(
    call.options.headers['x-chaos-token'],
    TOKEN
  );

  assert.equal(call.options.redirect, 'error');

  assert.ok(call.options.signal);
});

test('activates and verifies latency faults', async () => {
  const { client } = setup();

  const fault = await client.activate(configuration);

  assert.equal(fault.type, 'latency');
  assert.equal(fault.delayMs, 500);

  assert.deepEqual(
    client.getState().ownedFault,
    fault
  );
});

test('activates timeout faults', async () => {
  const { client } = setup();

  const fault = await client.activate({
    type: 'timeout',
    durationMs: 70000,
    delayMs: 3000,
  });

  assert.equal(fault.type, 'timeout');
  assert.equal(fault.delayMs, 3000);
});

test('activates HTTP 500 faults', async () => {
  const { client } = setup();

  const fault = await client.activate({
    type: 'http_500',
    durationMs: 70000,
  });

  assert.equal(fault.type, 'http_500');
  assert.equal(fault.delayMs, 0);
});

test('rejects unsupported faults', async () => {
  const { client } = setup();

  await assert.rejects(
    client.activate({
      ...configuration,
      type: 'unknown',
    }),
    /Unsupported fault type/
  );
});

test('rejects excessive fault duration', async () => {
  const { client } = setup();

  await assert.rejects(
    client.activate({
      ...configuration,
      durationMs: 120001,
    }),
    /Invalid fault duration/
  );
});

test('rejects excessive artificial delay', async () => {
  const { client } = setup();

  await assert.rejects(
    client.activate({
      ...configuration,
      delayMs: 10001,
    }),
    /Invalid fault delay/
  );
});

test('rejects delays for HTTP 500 faults', async () => {
  const { client } = setup();

  await assert.rejects(
    client.activate({
      ...configuration,
      type: 'http_500',
    }),
    /cannot specify a delay/
  );
});

test('rejects overlapping owned faults', async () => {
  const { client } = setup();

  await client.activate(configuration);

  await assert.rejects(
    client.activate(configuration),
    /Previous fault operation/
  );
});

test('rejects existing external faults', async () => {
  const { server, client } = setup();

  server.setActiveFault({
    ...configuration,
    startedAt: 1,
    expiresAt: 70001,
  });

  await assert.rejects(
    client.activate(configuration),
    /Another fault is already active/
  );
});

test('clears and verifies an owned fault', async () => {
  const { server, client } = setup();

  await client.activate(configuration);

  const result = await client.clear();

  assert.equal(result.cleanupVerified, true);
  assert.equal(result.alreadyInactive, false);
  assert.equal(server.getActiveFault(), null);
  assert.equal(client.getState().ownedFault, null);
});

test('clearing an inactive service is safe', async () => {
  const { client } = setup();

  assert.deepEqual(await client.clear(), {
    cleanupVerified: true,
    alreadyInactive: true,
  });
});

test('recognizes automatic fault expiration', async () => {
  const { server, client } = setup();

  await client.activate(configuration);

  server.setActiveFault(null);

  const result = await client.clear();

  assert.equal(result.cleanupVerified, true);
  assert.equal(result.alreadyInactive, true);
  assert.equal(client.getState().ownedFault, null);
});

test('refuses to clear an unowned fault', async () => {
  const { server, client } = setup();

  server.setActiveFault({
    ...configuration,
    startedAt: 1,
    expiresAt: 70001,
  });

  await assert.rejects(
    client.clear(),
    /not owned by this client/
  );

  assert.ok(server.getActiveFault());

  assert.equal(
    server.calls.some(
      call => call.options.method === 'DELETE'
    ),
    false
  );
});

test('refuses to clear a replaced fault', async () => {
  const { server, client } = setup();

  await client.activate(configuration);

  server.setActiveFault({
    ...configuration,
    startedAt: 999,
    expiresAt: 70999,
  });

  await assert.rejects(
    client.clear(),
    /not owned by this client/
  );
});

test('tracks uncertain activation after network failure', async () => {
  const server = createMockServer();

  const client = createFaultClient({
    token: TOKEN,
    fetchImpl: async (url, options) => {
      if (url.endsWith('/activate')) {
        throw new Error('Connection interrupted');
      }

      return server.fetchImpl(url, options);
    },
  });

  await assert.rejects(
    client.activate(configuration),
    /Connection interrupted/
  );

  assert.equal(
    client.getState().activationUncertain,
    true
  );
});

test('definite activation rejection clears uncertainty', async () => {
  const server = createMockServer();

  const client = createFaultClient({
    token: TOKEN,
    fetchImpl: async (url, options) => {
      if (url.endsWith('/activate')) {
        return new Response('{}', {
          status: 409,
        });
      }

      return server.fetchImpl(url, options);
    },
  });

  await assert.rejects(
    client.activate(configuration),
    /HTTP 409/
  );

  assert.equal(
    client.getState().activationUncertain,
    false
  );
});

test('returned fault state cannot mutate ownership', async () => {
  const { client } = setup();

  const fault = await client.activate(configuration);

  fault.delayMs = 9999;

  const state = client.getState();

  state.ownedFault.delayMs = 8888;

  assert.equal(
    client.getState().ownedFault.delayMs,
    500
  );
});

test('rejects concurrent activation operations', async () => {
  const { client } = setup();

  const first = client.activate(configuration);

  await assert.rejects(
    client.activate(configuration),
    /Previous fault operation/
  );

  await first;
});

test('rejects disabled chaos endpoints', async () => {
  const client = createFaultClient({
    token: TOKEN,
    fetchImpl: async () =>
      new Response('{}', { status: 404 }),
  });

  await assert.rejects(
    client.status(),
    /HTTP 404/
  );
});

test('does not expose the control token in state', () => {
  const { client } = setup();

  assert.equal(
    JSON.stringify(client.getState()).includes(TOKEN),
    false
  );
});