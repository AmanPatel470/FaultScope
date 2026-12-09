'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { setTimeout: sleep } = require('node:timers/promises');

const {
  createFaultController,
} = require('../lib/fault-controller');

const {
  createFaultMiddleware,
} = require('../lib/fault-middleware');

function createResponse() {
  const res = new EventEmitter();

  res.statusCode = 200;
  res.body = null;
  res.destroyed = false;
  res.writableEnded = false;

  res.status = function (code) {
    this.statusCode = code;
    return this;
  };

  res.json = function (body) {
    this.body = body;
    this.writableEnded = true;
    return this;
  };

  return res;
}

function setup(t) {
  const controller = createFaultController({
    enabled: true,
  });

  t.after(() => controller.clear());

  const middleware = createFaultMiddleware({
    controller,
  });

  return {
    controller,
    middleware,
    req: { aborted: false },
    res: createResponse(),
  };
}

test('requires a valid fault controller', () => {
  assert.throws(
    () => createFaultMiddleware({}),
    /fault controller is required/
  );
});

test('passes requests through when no fault is active', (t) => {
  const { middleware, req, res } = setup(t);

  let calls = 0;

  middleware(req, res, () => calls++);

  assert.equal(calls, 1);
  assert.equal(res.statusCode, 200);
});

test('injects HTTP 500 without calling business logic', (t) => {
  const {
    controller, middleware, req, res,
  } = setup(t);

  controller.activate({
    type: 'http_500',
    durationMs: 1000,
  });

  let calls = 0;

  middleware(req, res, () => calls++);

  assert.equal(calls, 0);
  assert.equal(res.statusCode, 500);

  assert.equal(
    res.body.error.code,
    'CHAOS_INJECTED_FAILURE'
  );
});

test('latency fault delays business logic', async (t) => {
  const {
    controller, middleware, req, res,
  } = setup(t);

  controller.activate({
    type: 'latency',
    durationMs: 1000,
    delayMs: 50,
  });

  let calls = 0;
  const startedAt = performance.now();

  const completed = new Promise(resolve => {
    middleware(req, res, () => {
      calls++;
      resolve();
    });
  });

  assert.equal(calls, 0);

  await completed;

  assert.equal(calls, 1);
  assert.ok(performance.now() - startedAt >= 40);
});

test('timeout fault delays request processing', async (t) => {
  const {
    controller, middleware, req, res,
  } = setup(t);

  controller.activate({
    type: 'timeout',
    durationMs: 1000,
    delayMs: 100,
  });

  let calls = 0;

  const completed = new Promise(resolve => {
    middleware(req, res, () => {
      calls++;
      resolve();
    });
  });

  assert.equal(calls, 0);

  await completed;

  assert.equal(calls, 1);
});

test('cancels delayed processing when client disconnects', async (t) => {
  const {
    controller, middleware, req, res,
  } = setup(t);

  controller.activate({
    type: 'timeout',
    durationMs: 1000,
    delayMs: 100,
  });

  let calls = 0;

  middleware(req, res, () => calls++);

  res.destroyed = true;
  res.emit('close');

  await sleep(150);

  assert.equal(calls, 0);
  assert.equal(res.listenerCount('close'), 0);
});

test('does not process an already aborted request', async (t) => {
  const {
    controller, middleware, req, res,
  } = setup(t);

  controller.activate({
    type: 'latency',
    durationMs: 1000,
    delayMs: 50,
  });

  req.aborted = true;

  let calls = 0;

  middleware(req, res, () => calls++);

  await sleep(100);

  assert.equal(calls, 0);
});

test('removes close listener after delay completes', async (t) => {
  const {
    controller, middleware, req, res,
  } = setup(t);

  controller.activate({
    type: 'latency',
    durationMs: 1000,
    delayMs: 20,
  });

  await new Promise(resolve => {
    middleware(req, res, resolve);
  });

  assert.equal(res.listenerCount('close'), 0);
});

test('restores normal behaviour after fault cleanup', (t) => {
  const {
    controller, middleware, req, res,
  } = setup(t);

  controller.activate({
    type: 'http_500',
    durationMs: 1000,
  });

  controller.clear();

  let calls = 0;

  middleware(req, res, () => calls++);

  assert.equal(calls, 1);
  assert.equal(res.statusCode, 200);
});

test('restores normal behaviour after fault expiration', (t) => {
  let clock = 0;

  const controller = createFaultController({
    enabled: true,
    now: () => clock,
  });

  t.after(() => controller.clear());

  const middleware = createFaultMiddleware({
    controller,
  });

  controller.activate({
    type: 'http_500',
    durationMs: 1000,
  });

  clock = 1000;

  let calls = 0;

  middleware(
    { aborted: false },
    createResponse(),
    () => calls++
  );

  assert.equal(calls, 1);
});


test('manual cleanup cancels pending delayed requests', async t => {
  const {
    controller, middleware, req, res,
  } = setup(t);

  controller.activate({
    type: 'latency',
    durationMs: 1000,
    delayMs: 100,
  });

  let calls = 0;

  middleware(req, res, () => calls++);

  controller.clear();

  assert.equal(res.statusCode, 503);
  assert.equal(
    res.body.error.code,
    'CHAOS_FAULT_CANCELLED'
  );

  assert.equal(calls, 0);
  assert.equal(res.listenerCount('close'), 0);

  await sleep(150);

  assert.equal(calls, 0);
});

test('expiration cancels pending delayed requests', async t => {
  const {
    controller, middleware, req, res,
  } = setup(t);

  controller.activate({
    type: 'timeout',
    durationMs: 30,
    delayMs: 200,
  });

  let calls = 0;

  middleware(req, res, () => calls++);

  await sleep(100);

  assert.equal(res.statusCode, 503);
  assert.equal(
    res.body.error.code,
    'CHAOS_FAULT_CANCELLED'
  );

  assert.equal(calls, 0);
  assert.equal(controller.getActiveFault(), null);
});

test('disconnected requests are not resumed by cleanup', t => {
  const {
    controller, middleware, req, res,
  } = setup(t);

  controller.activate({
    type: 'timeout',
    durationMs: 1000,
    delayMs: 500,
  });

  let calls = 0;

  middleware(req, res, () => calls++);

  res.destroyed = true;
  res.emit('close');

  controller.clear();

  assert.equal(calls, 0);
  assert.equal(res.body, null);
  assert.equal(res.listenerCount('close'), 0);
});

test('limits concurrent artificially delayed requests', t => {
  const {
    controller, middleware,
  } = setup(t);

  const {
    LIMITS,
  } = require('../lib/fault-controller');

  controller.activate({
    type: 'latency',
    durationMs: 1000,
    delayMs: 500,
  });

  const responses = [];

  for (
    let i = 0;
    i < LIMITS.maxPendingRequests;
    i++
  ) {
    const response = createResponse();

    responses.push(response);

    middleware(
      { aborted: false },
      response,
      () => assert.fail('Unexpected business execution')
    );
  }

  const overflow = createResponse();

  middleware(
    { aborted: false },
    overflow,
    () => assert.fail('Capacity should be enforced')
  );

  assert.equal(overflow.statusCode, 503);

  assert.equal(
    overflow.body.error.code,
    'CHAOS_CAPACITY_EXCEEDED'
  );

  controller.clear();

  for (const response of responses) {
    assert.equal(response.statusCode, 503);
    assert.equal(response.listenerCount('close'), 0);
  }
});

test('capacity is released after client disconnection', t => {
  const {
    controller, middleware,
  } = setup(t);

  const {
    LIMITS,
  } = require('../lib/fault-controller');

  controller.activate({
    type: 'latency',
    durationMs: 1000,
    delayMs: 500,
  });

  const responses = [];

  for (
    let i = 0;
    i < LIMITS.maxPendingRequests;
    i++
  ) {
    const response = createResponse();

    responses.push(response);

    middleware(
      { aborted: false },
      response,
      () => {}
    );
  }

  responses[0].destroyed = true;
  responses[0].emit('close');

  const replacement = createResponse();

  middleware(
    { aborted: false },
    replacement,
    () => {}
  );

  assert.equal(replacement.body, null);

  controller.clear();

  assert.equal(replacement.statusCode, 503);

  assert.equal(
    replacement.body.error.code,
    'CHAOS_FAULT_CANCELLED'
  );
});

test('new activation is isolated from previous cancellation', t => {
  const {
    controller, middleware,
  } = setup(t);

  controller.activate({
    type: 'latency',
    durationMs: 1000,
    delayMs: 500,
  });

  const previousSignal =
    controller.getCancellationSignal();

  controller.clear();

  assert.equal(previousSignal.aborted, true);

  controller.activate({
    type: 'latency',
    durationMs: 1000,
    delayMs: 500,
  });

  const newSignal =
    controller.getCancellationSignal();

  assert.notEqual(previousSignal, newSignal);
  assert.equal(newSignal.aborted, false);

  const response = createResponse();

  middleware(
    { aborted: false },
    response,
    () => {}
  );

  assert.equal(response.body, null);

  controller.clear();

  assert.equal(newSignal.aborted, true);
  assert.equal(response.statusCode, 503);
});
