'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  createFaultController,
  LIMITS,
} = require('../lib/fault-controller');

test('chaos is disabled by default', () => {
  const controller = createFaultController();

  assert.equal(controller.status().enabled, false);

  assert.throws(
    () => controller.activate({
      type: 'http_500',
      durationMs: 1000,
    }),
    /disabled/
  );
});

test('starts without an active fault', () => {
  const controller = createFaultController({
    enabled: true,
  });

  assert.equal(controller.getActiveFault(), null);
});

test('activates an HTTP 500 fault', (t) => {
  const controller = createFaultController({
    enabled: true,
  });

  t.after(() => controller.clear());

  controller.activate({
    type: 'http_500',
    durationMs: 1000,
  });

  assert.equal(
    controller.getActiveFault().type,
    'http_500'
  );
});

test('activates a latency fault', (t) => {
  const controller = createFaultController({
    enabled: true,
  });

  t.after(() => controller.clear());

  controller.activate({
    type: 'latency',
    durationMs: 1000,
    delayMs: 500,
  });

  assert.equal(
    controller.getActiveFault().delayMs,
    500
  );
});

test('activates a timeout fault', (t) => {
  const controller = createFaultController({
    enabled: true,
  });

  t.after(() => controller.clear());

  controller.activate({
    type: 'timeout',
    durationMs: 1000,
    delayMs: 3000,
  });

  assert.equal(
    controller.getActiveFault().type,
    'timeout'
  );
});

test('rejects unsupported fault types', () => {
  const controller = createFaultController({
    enabled: true,
  });

  assert.throws(
    () => controller.activate({
      type: 'unknown',
      durationMs: 1000,
    }),
    /Unsupported/
  );
});

test('rejects invalid fault durations', () => {
  const controller = createFaultController({
    enabled: true,
  });

  for (const durationMs of [
    0,
    -1,
    1.5,
    NaN,
    Infinity,
    '1000',
    LIMITS.maxDurationMs + 1,
  ]) {
    assert.throws(
      () => controller.activate({
        type: 'http_500',
        durationMs,
      }),
      /Invalid fault duration/
    );
  }
});

test('rejects invalid artificial delays', () => {
  const controller = createFaultController({
    enabled: true,
  });

  for (const delayMs of [
    0,
    -1,
    1.5,
    NaN,
    Infinity,
    '500',
    LIMITS.maxDelayMs + 1,
  ]) {
    assert.throws(
      () => controller.activate({
        type: 'latency',
        durationMs: 1000,
        delayMs,
      }),
      /Invalid fault delay/
    );
  }
});

test('rejects delays for HTTP 500 faults', () => {
  const controller = createFaultController({
    enabled: true,
  });

  assert.throws(
    () => controller.activate({
      type: 'http_500',
      durationMs: 1000,
      delayMs: 500,
    }),
    /cannot specify a delay/
  );
});

test('rejects overlapping faults', (t) => {
  const controller = createFaultController({
    enabled: true,
  });

  t.after(() => controller.clear());

  controller.activate({
    type: 'http_500',
    durationMs: 1000,
  });

  assert.throws(
    () => controller.activate({
      type: 'latency',
      durationMs: 1000,
      delayMs: 500,
    }),
    /already active/
  );
});

test('manually clears an active fault', () => {
  const controller = createFaultController({
    enabled: true,
  });

  controller.activate({
    type: 'http_500',
    durationMs: 1000,
  });

  controller.clear();

  assert.equal(controller.getActiveFault(), null);
});

test('expires faults at the configured deadline', () => {
  let currentTime = 0;

  const controller = createFaultController({
    enabled: true,
    now: () => currentTime,
  });

  controller.activate({
    type: 'http_500',
    durationMs: 1000,
  });

  currentTime = 999;

  assert.notEqual(
    controller.getActiveFault(),
    null
  );

  currentTime = 1000;

  assert.equal(
    controller.getActiveFault(),
    null
  );
});

test('automatically clears expired faults', async () => {
  let clock = 0;

  const controller = createFaultController({
    enabled: true,
    now: () => clock,
  });

  controller.activate({
    type: 'http_500',
    durationMs: 20,
  });

  await new Promise(
    resolve => setTimeout(resolve, 100)
  );

  // The clock is deliberately frozen.
  // Only the expiration timer can clear this fault.
  assert.equal(controller.getActiveFault(), null);
});

test('allows a new fault after cleanup', (t) => {
  const controller = createFaultController({
    enabled: true,
  });

  t.after(() => controller.clear());

  controller.activate({
    type: 'http_500',
    durationMs: 1000,
  });

  controller.clear();

  controller.activate({
    type: 'latency',
    durationMs: 1000,
    delayMs: 500,
  });

  assert.equal(
    controller.getActiveFault().type,
    'latency'
  );
});

test('returned fault state cannot mutate controller', (t) => {
  const controller = createFaultController({
    enabled: true,
  });

  t.after(() => controller.clear());

  const fault = controller.activate({
    type: 'http_500',
    durationMs: 1000,
  });

  fault.type = 'invalid';

  assert.equal(
    controller.getActiveFault().type,
    'http_500'
  );
});
