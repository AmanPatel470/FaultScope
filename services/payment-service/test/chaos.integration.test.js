'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { randomUUID } = require('node:crypto');
const { setTimeout: sleep } = require('node:timers/promises');

const { createApp } = require('../src/app');

const TOKEN = 'integration-test-only-token-123456789';

async function setup(t, enabled = true) {
  const app = createApp({
    config: {
      serviceName: 'payment-service',
      nodeEnv: 'development',
      declineAboveCents: 500000,
      chaosEnabled: enabled,
      chaosToken: TOKEN,
    },
  });

  const server = app.listen(0, '127.0.0.1');

  await once(server, 'listening');

  const base = `http://127.0.0.1:${server.address().port}`;

  t.after(async () => {
    await new Promise(resolve => {
      server.close(resolve);
      server.closeAllConnections();
    });
  });

  async function request(path, options = {}) {
    const {
      method = 'GET',
      body,
      authenticated = true,
      token = TOKEN,
      signal,
    } = options;

    const headers = {};

    if (authenticated) {
      headers['x-chaos-token'] = token;
    }

    if (body !== undefined) {
      headers['content-type'] = 'application/json';
    }

    const response = await fetch(`${base}${path}`, {
      method,
      headers,
      body: body === undefined
        ? undefined
        : JSON.stringify(body),
      signal: signal || AbortSignal.timeout(5000),
    });

    return {
      status: response.status,
      body: await response.json(),
    };
  }

  function activate(type, durationMs, delayMs = 0) {
    return request('/internal/chaos/activate', {
      method: 'POST',
      body: { type, durationMs, delayMs },
    });
  }

  function clear() {
    return request('/internal/chaos/clear', {
      method: 'DELETE',
    });
  }

  function payment(orderId = randomUUID(), signal) {
    return request('/payments', {
      method: 'POST',
      authenticated: false,
      body: {
        orderId,
        amountCents: 1999,
        currency: 'USD',
      },
      signal,
    });
  }

  return {
    request,
    activate,
    clear,
    payment,
  };
}

test('disabled chaos API returns HTTP 404', async t => {
  const { request } = await setup(t, false);

  const result = await request('/internal/chaos/status');

  assert.equal(result.status, 404);
});

test('enabled chaos API rejects missing credentials', async t => {
  const { request } = await setup(t);

  const result = await request('/internal/chaos/status', {
    authenticated: false,
  });

  assert.equal(result.status, 401);
});

test('enabled chaos API rejects incorrect credentials', async t => {
  const { request } = await setup(t);

  const result = await request('/internal/chaos/status', {
    token: 'wrong-token',
  });

  assert.equal(result.status, 401);
});

test('authenticated chaos API returns initial state', async t => {
  const { request } = await setup(t);

  const result = await request('/internal/chaos/status');

  assert.equal(result.status, 200);
  assert.equal(result.body.enabled, true);
  assert.equal(result.body.activeFault, null);
});

test('payment works normally without active faults', async t => {
  const { payment } = await setup(t);

  const result = await payment();

  assert.equal(result.status, 201);
});

test('HTTP 500 fault prevents payment creation', async t => {
  const { activate, payment, clear } = await setup(t);

  const orderId = randomUUID();

  const activation = await activate('http_500', 3000);

  assert.equal(activation.status, 201);

  const failed = await payment(orderId);

  assert.equal(failed.status, 500);
  assert.equal(
    failed.body.error.code,
    'CHAOS_INJECTED_FAILURE'
  );

  await clear();

  const recovered = await payment(orderId);

  // A 201 proves the injected failure did not create
  // a payment for this order.
  assert.equal(recovered.status, 201);
});

test('health remains available during an HTTP 500 fault', async t => {
  const { activate, request } = await setup(t);

  await activate('http_500', 3000);

  const result = await request('/health', {
    authenticated: false,
  });

  assert.equal(result.status, 200);
  assert.equal(result.body.status, 'ok');
});

test('rejects overlapping fault activation', async t => {
  const { activate } = await setup(t);

  const first = await activate('http_500', 3000);
  const second = await activate('latency', 3000, 500);

  assert.equal(first.status, 201);
  assert.equal(second.status, 409);
});

test('rejects excessive fault duration', async t => {
  const { activate } = await setup(t);

  const result = await activate('http_500', 120001);

  assert.equal(result.status, 400);
});

test('latency fault delays a real HTTP request', async t => {
  const { activate, payment } = await setup(t);

  const activation = await activate('latency', 3000, 300);

  assert.equal(activation.status, 201);

  const startedAt = performance.now();
  const result = await payment();
  const elapsed = performance.now() - startedAt;

  assert.equal(result.status, 201);
  assert.ok(elapsed >= 280);
});

test('timeout fault causes an actual client timeout', async t => {
  const { activate, payment, clear } = await setup(t);

  const orderId = randomUUID();

  const activation = await activate('timeout', 3000, 800);

  assert.equal(activation.status, 201);

  await assert.rejects(
    () => payment(orderId, AbortSignal.timeout(200)),
    error => error.name === 'TimeoutError'
  );

  await clear();

  // Allow the original delay deadline to pass.
  await sleep(900);

  const recovered = await payment(orderId);

  // The disconnected request must not have created
  // a payment in the background.
  assert.equal(recovered.status, 201);
});

test('manual cleanup restores normal payment behaviour', async t => {
  const { activate, payment, clear } = await setup(t);

  await activate('http_500', 3000);

  assert.equal((await payment()).status, 500);

  const cleanup = await clear();

  assert.equal(cleanup.status, 200);
  assert.equal(cleanup.body.activeFault, null);

  assert.equal((await payment()).status, 201);
});

test('automatic expiration restores normal behaviour', async t => {
  const { activate, payment, request } = await setup(t);

  await activate('http_500', 1000);

  assert.equal((await payment()).status, 500);

  await sleep(1200);

  const status = await request('/internal/chaos/status');

  assert.equal(status.body.activeFault, null);
  assert.equal((await payment()).status, 201);
});

test('payment idempotency survives fault recovery', async t => {
  const { activate, payment, clear } = await setup(t);

  const orderId = randomUUID();

  const original = await payment(orderId);

  assert.equal(original.status, 201);

  await activate('http_500', 3000);

  assert.equal((await payment(orderId)).status, 500);

  await clear();

  const replay = await payment(orderId);

  assert.equal(replay.status, 200);
  assert.equal(replay.body.idempotentReplay, true);
});

test('independent application instances isolate fault state', async t => {
  const first = await setup(t);
  const second = await setup(t);

  await first.activate('http_500', 3000);

  assert.equal((await first.payment()).status, 500);
  assert.equal((await second.payment()).status, 201);
});


test('emergency cleanup cancels a pending HTTP payment', async t => {
  const {
    activate, payment, clear,
  } = await setup(t);

  const orderId = randomUUID();

  const activation = await activate(
    'latency',
    10000,
    3000
  );

  assert.equal(activation.status, 201);

  const startedAt = performance.now();

  const pending = payment(orderId);

  await sleep(150);

  const cleanup = await clear();

  assert.equal(cleanup.status, 200);

  const cancelled = await pending;

  assert.equal(cancelled.status, 503);

  assert.equal(
    cancelled.body.error.code,
    'CHAOS_FAULT_CANCELLED'
  );

  assert.ok(
    performance.now() - startedAt < 2500
  );

  const recovered = await payment(orderId);

  assert.equal(recovered.status, 201);
});

test('fault expiration cancels an in-flight HTTP payment', async t => {
  const {
    activate, payment, request,
  } = await setup(t);

  const orderId = randomUUID();

  const activation = await activate(
    'latency',
    500,
    3000
  );

  assert.equal(activation.status, 201);

  const result = await payment(orderId);

  assert.equal(result.status, 503);

  assert.equal(
    result.body.error.code,
    'CHAOS_FAULT_CANCELLED'
  );

  const status = await request(
    '/internal/chaos/status'
  );

  assert.equal(status.body.activeFault, null);

  const recovered = await payment(orderId);

  assert.equal(recovered.status, 201);
});
