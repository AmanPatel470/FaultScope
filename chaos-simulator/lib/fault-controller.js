'use strict';

const { setMaxListeners } = require('node:events');

const LIMITS = Object.freeze({
  maxDurationMs: 120_000,
  maxDelayMs: 10_000,
  maxPendingRequests: 32,
});

const FAULT_TYPES = Object.freeze([
  'http_500',
  'latency',
  'timeout',
]);

function createFaultController({
  enabled = false,
  now = () => performance.now(),
} = {}) {
  let activeFault = null;
  let expirationTimer = null;
  let cancellation = null;

  function clear() {
    if (expirationTimer !== null) {
      clearTimeout(expirationTimer);
      expirationTimer = null;
    }

    const previousCancellation = cancellation;

    activeFault = null;
    cancellation = null;

    if (previousCancellation) {
      previousCancellation.abort();
    }
  }

  function getActiveFault() {
    if (
      activeFault &&
      now() >= activeFault.expiresAt
    ) {
      clear();
    }

    return activeFault
      ? { ...activeFault }
      : null;
  }

  function getCancellationSignal() {
    if (!getActiveFault()) {
      return null;
    }

    return cancellation.signal;
  }

  function activate({
    type,
    durationMs,
    delayMs = 0,
  } = {}) {
    if (!enabled) {
      throw new Error('Chaos injection is disabled');
    }

    if (getActiveFault()) {
      throw new Error('A fault is already active');
    }

    if (!FAULT_TYPES.includes(type)) {
      throw new Error('Unsupported fault type');
    }

    if (
      !Number.isInteger(durationMs) ||
      durationMs <= 0 ||
      durationMs > LIMITS.maxDurationMs
    ) {
      throw new Error('Invalid fault duration');
    }

    if (type === 'http_500') {
      if (delayMs !== 0) {
        throw new Error(
          'HTTP 500 faults cannot specify a delay'
        );
      }
    } else if (
      !Number.isInteger(delayMs) ||
      delayMs <= 0 ||
      delayMs > LIMITS.maxDelayMs
    ) {
      throw new Error('Invalid fault delay');
    }

    const startedAt = now();

    cancellation = new AbortController();

    setMaxListeners(
      LIMITS.maxPendingRequests,
      cancellation.signal
    );

    activeFault = {
      type,
      durationMs,
      delayMs,
      startedAt,
      expiresAt: startedAt + durationMs,
    };

    expirationTimer = setTimeout(
      clear,
      durationMs
    );

    expirationTimer.unref();

    return { ...activeFault };
  }

  function status() {
    return {
      enabled,
      activeFault: getActiveFault(),
    };
  }

  return {
    activate,
    clear,
    getActiveFault,
    getCancellationSignal,
    status,
  };
}

module.exports = {
  createFaultController,
  LIMITS,
  FAULT_TYPES,
};
