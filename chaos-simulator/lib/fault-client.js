'use strict';

const {
  LIMITS,
  FAULT_TYPES,
} = require('./fault-controller');

function createFaultClient({
  token,
  fetchImpl = globalThis.fetch,
} = {}) {
  const baseUrl = 'http://127.0.0.1:3003';

  if (typeof token !== 'string' || token.length < 32) {
    throw new Error(
      'A valid chaos control token is required'
    );
  }

  if (typeof fetchImpl !== 'function') {
    throw new TypeError(
      'A fetch implementation is required'
    );
  }

  let ownedFault = null;
  let activationUncertain = false;
  let busy = false;

  async function request(method, endpoint, body) {
    const response = await fetchImpl(
      `${baseUrl}/internal/chaos/${endpoint}`,
      {
        method,
        redirect: 'error',
        headers: {
          'content-type': 'application/json',
          'x-chaos-token': token,
        },
        body: body === undefined
          ? undefined
          : JSON.stringify(body),
        signal: AbortSignal.timeout(5000),
      }
    );

    if (!response.ok) {
      const error = new Error(
        `Chaos control request failed: HTTP ${response.status}`
      );

      error.statusCode = response.status;

      throw error;
    }

    return response.json();
  }

  async function status() {
    const result = await request('GET', 'status');

    if (
      result?.enabled !== true ||
      !Object.hasOwn(result, 'activeFault')
    ) {
      throw new Error('Invalid chaos status response');
    }

    return result;
  }

  function validateFault({
    type,
    durationMs,
    delayMs = 0,
  }) {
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

    return {
      type,
      durationMs,
      delayMs,
    };
  }

  function matchesFault(actual, expected) {
    return Boolean(
      actual &&
      expected &&
      actual.type === expected.type &&
      actual.startedAt === expected.startedAt &&
      actual.expiresAt === expected.expiresAt &&
      actual.durationMs === expected.durationMs &&
      actual.delayMs === expected.delayMs
    );
  }

  async function activate(configuration) {
    if (busy || ownedFault || activationUncertain) {
      throw new Error(
        'Previous fault operation must be resolved first'
      );
    }

    const fault = validateFault(configuration);

    busy = true;

    try {
      const before = await status();

      if (before.activeFault !== null) {
        throw new Error(
          'Another fault is already active'
        );
      }

      activationUncertain = true;

      let result;

      try {
        result = await request(
          'POST',
          'activate',
          fault
        );
      } catch (error) {
        if (
          [400, 401, 403, 404, 409].includes(
            error.statusCode
          )
        ) {
          activationUncertain = false;
        }

        throw error;
      }

      const active = result?.activeFault;

      if (
        !active ||
        active.type !== fault.type ||
        active.durationMs !== fault.durationMs ||
        active.delayMs !== fault.delayMs ||
        !Number.isFinite(active.startedAt) ||
        !Number.isFinite(active.expiresAt) ||
        active.expiresAt <= active.startedAt
      ) {
        throw new Error(
          'Invalid fault activation response'
        );
      }

      ownedFault = { ...active };
      activationUncertain = false;

      const confirmed = await status();

      if (
        !matchesFault(
          confirmed.activeFault,
          ownedFault
        )
      ) {
        throw new Error(
          'Fault activation could not be verified'
        );
      }

      return { ...ownedFault };
    } finally {
      busy = false;
    }
  }

  async function clear() {
    if (busy) {
      throw new Error(
        'Another fault operation is in progress'
      );
    }

    busy = true;

    try {
      const current = await status();

      if (current.activeFault === null) {
        ownedFault = null;
        activationUncertain = false;

        return {
          cleanupVerified: true,
          alreadyInactive: true,
        };
      }

      if (
        !ownedFault ||
        !matchesFault(
          current.activeFault,
          ownedFault
        )
      ) {
        throw new Error(
          'Refusing to clear a fault not owned by this client'
        );
      }

      await request('DELETE', 'clear');

      const confirmed = await status();

      if (confirmed.activeFault !== null) {
        throw new Error(
          'Fault cleanup could not be verified'
        );
      }

      ownedFault = null;
      activationUncertain = false;

      return {
        cleanupVerified: true,
        alreadyInactive: false,
      };
    } finally {
      busy = false;
    }
  }

  function getState() {
    return {
      ownedFault: ownedFault
        ? { ...ownedFault }
        : null,
      activationUncertain,
      busy,
    };
  }

  return {
    status,
    activate,
    clear,
    getState,
  };
}

module.exports = {
  createFaultClient,
};