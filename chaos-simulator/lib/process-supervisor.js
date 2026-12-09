'use strict';

const { spawn } = require('node:child_process');
const { existsSync } = require('node:fs');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const { setTimeout: sleep } = require('node:timers/promises');

const LIMITS = Object.freeze({
  maxStartupTimeoutMs: 30000,
  maxShutdownTimeoutMs: 10000,
  maxHealthIntervalMs: 2000,
  maxHealthRequestTimeoutMs: 5000,
});

function validateInteger(value, min, max, name) {
  if (
    !Number.isInteger(value) ||
    value < min ||
    value > max
  ) {
    throw new Error(`Invalid ${name}`);
  }
}

function validateHealthUrl(value) {
  const url = new URL(value);

  if (
    url.protocol !== 'http:' ||
    !['localhost', '127.0.0.1', '[::1]'].includes(
      url.hostname
    ) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      'Health URL must be a local HTTP endpoint'
    );
  }

  return url.toString();
}

function createProcessSupervisor({
  name,
  cwd,
  args,
  healthUrl,
  env = {},
  startupTimeoutMs = 15000,
  shutdownTimeoutMs = 5000,
  healthIntervalMs = 250,
  healthRequestTimeoutMs = 1000,
  fetchImpl = globalThis.fetch,
onEvent = () => {},
verifyOwnership = async () => true,
outputFd = null,
} = {}) {

  if (typeof name !== 'string' || !name.trim()) {
    throw new Error('Process name is required');
  }

  if (
    typeof cwd !== 'string' ||
    !path.isAbsolute(cwd) ||
    !existsSync(cwd)
  ) {
    throw new Error(
      'An existing absolute working directory is required'
    );
  }

  if (
    !Array.isArray(args) ||
    args.length === 0 ||
    args.some(arg => typeof arg !== 'string')
  ) {
    throw new Error('Valid Node.js arguments are required');
  }

  if (
    args.some(arg =>
      arg === '--watch' ||
      arg.startsWith('--watch-')
    )
  ) {
    throw new Error(
      'Watch mode is not supported'
    );
  }

  if (
    !env ||
    typeof env !== 'object' ||
    Array.isArray(env)
  ) {
    throw new Error('Invalid process environment');
  }

  if (typeof fetchImpl !== 'function') {
    throw new Error('Invalid fetch implementation');
  }

  if (typeof onEvent !== 'function') {
    throw new Error('Invalid event callback');
  }


  if (typeof verifyOwnership !== 'function') {
  throw new Error('Invalid ownership verifier');
}

if (
  outputFd !== null &&
  (!Number.isInteger(outputFd) || outputFd < 0)
) {
  throw new Error('Invalid process output descriptor');
}

  const localHealthUrl = validateHealthUrl(healthUrl);

  validateInteger(
    startupTimeoutMs,
    100,
    LIMITS.maxStartupTimeoutMs,
    'startup timeout'
  );

  validateInteger(
    shutdownTimeoutMs,
    100,
    LIMITS.maxShutdownTimeoutMs,
    'shutdown timeout'
  );

  validateInteger(
    healthIntervalMs,
    20,
    LIMITS.maxHealthIntervalMs,
    'health interval'
  );

  validateInteger(
    healthRequestTimeoutMs,
    50,
    LIMITS.maxHealthRequestTimeoutMs,
    'health request timeout'
  );

  const processArgs = [...args];

  const processEnv = {
    ...process.env,
    ...env,
    NODE_ENV: 'development',
    CHAOS_ENABLED: 'false',
  };

  delete processEnv.CHAOS_CONTROL_TOKEN;

  let child = null;
  let exitPromise = null;
  let busy = false;

  let status = 'stopped';
  let generation = 0;
  let startCount = 0;
  let crashCount = 0;
  let restartCount = 0;

  let lastStartedAt = null;
  let lastExitedAt = null;
  let lastExitCode = null;
  let lastExitSignal = null;
  let lastError = null;
  let eventFailure = null;

  function emit(type, details = {}) {
    try {
      onEvent({
        type,
        service: name,
        timestamp: new Date().toISOString(),
        generation,
        ...details,
      });
    } catch (error) {
      eventFailure = String(
        error?.message ?? error
      );
    }
  }

  function isRunning() {
    return Boolean(
      child &&
      child.pid &&
      child.exitCode === null &&
      child.signalCode === null
    );
  }

  function getState() {
    return {
      name,
      status,
      running: isRunning(),
      pid: isRunning() ? child.pid : null,
      busy,
      generation,
      startCount,
      crashCount,
      restartCount,
      lastStartedAt,
      lastExitedAt,
      lastExitCode,
      lastExitSignal,
      lastError,
      eventFailure,
    };
  }

  async function exclusive(operation) {
    if (busy) {
      throw new Error(
        'Another process operation is in progress'
      );
    }

    busy = true;

    try {
      return await operation();
    } finally {
      busy = false;
    }
  }

  async function probeHealth(signal) {
    try {
      const timeoutSignal = AbortSignal.timeout(
        healthRequestTimeoutMs
      );

      const response = await fetchImpl(
        localHealthUrl,
        {
          method: 'GET',
          redirect: 'error',
          signal: signal
            ? AbortSignal.any([
                signal,
                timeoutSignal,
              ])
            : timeoutSignal,
        }
      );

      if (!response.ok) {
        return false;
      }

      const data = await response.json();

      return data?.status === 'ok';

    } catch (error) {
      signal?.throwIfAborted();

      return false;
    }
  }

  async function waitForHealthy({ signal } = {}) {
    const started = performance.now();

    while (
      performance.now() - started <
      startupTimeoutMs
    ) {
      signal?.throwIfAborted();

      if (!isRunning()) {
        throw new Error(
          `${name} exited before becoming healthy`
        );
      }

      const healthy = await probeHealth(signal);

      if (
  healthy &&
  isRunning() &&
  await verifyOwnership({
    pid: child.pid,
    healthUrl: localHealthUrl,
    signal,
  }) &&
  isRunning()
) {
        status = 'healthy';

        const startupTimeMs =
          performance.now() - started;

        emit('process_healthy', {
          pid: child.pid,
          startupTimeMs,
        });

        return {
          healthy: true,
          pid: child.pid,
          startupTimeMs,
        };
      }

      await sleep(
        healthIntervalMs,
        undefined,
        { signal }
      );
    }

    throw new Error(
      `${name} health verification timed out`
    );
  }

  async function startInternal({ signal } = {}) {
    signal?.throwIfAborted();

    if (child) {
      throw new Error(
        `${name} already has an owned process`
      );
    }

    if (await probeHealth(signal)) {
      throw new Error(
        'Health endpoint is already occupied'
      );
    }

    status = 'starting';
    generation++;
    lastError = null;

    const instance = spawn(
      process.execPath,
      processArgs,
      {
        cwd,
        env: processEnv,
        shell: false,
        detached: false,
        windowsHide: true,
        stdio: outputFd === null
  ? 'ignore'
  : ['ignore', outputFd, outputFd],
      }
    );

    child = instance;

    exitPromise = new Promise(resolve => {
      instance.once('close', (code, exitSignal) => {
        lastExitedAt = new Date().toISOString();
        lastExitCode = code;
        lastExitSignal = exitSignal;

        if (child === instance) {
          child = null;
          status = 'stopped';
        }

        emit('process_exited', {
          pid: instance.pid ?? null,
          code,
          signal: exitSignal,
        });

        resolve({
          code,
          signal: exitSignal,
        });
      });
    });

    instance.on('error', error => {
      lastError = error.message;

      emit('process_error', {
        error: lastError,
      });
    });

    try {
      await new Promise((resolve, reject) => {
        instance.once('spawn', resolve);
        instance.once('error', reject);
      });

      startCount++;
      lastStartedAt = new Date().toISOString();

      emit('process_started', {
        pid: instance.pid,
      });

      return await waitForHealthy({ signal });

    } catch (error) {
      lastError = error.message;

      if (child === instance) {
        await terminateInternal('startup_failed');
      }

      throw error;
    }
  }

  async function terminateInternal(reason) {
    if (!child) {
      return {
        stopped: true,
        alreadyStopped: true,
      };
    }

    const instance = child;
    const pid = instance.pid;
    const completion = exitPromise;

    status = 'stopping';

    emit('process_termination_started', {
      pid,
      reason,
    });

    // Only terminate the ChildProcess instance
    // created and owned by this supervisor.
    if (isRunning()) {
      instance.kill('SIGKILL');
    }

    let timer;

    try {
      const result = await Promise.race([
        completion,

        new Promise((_, reject) => {
          timer = setTimeout(() => {
            reject(
              new Error(
                `${name} termination timed out`
              )
            );
          }, shutdownTimeoutMs);
        }),
      ]);

      return {
        stopped: true,
        alreadyStopped: false,
        pid,
        ...result,
      };

    } finally {
      clearTimeout(timer);
    }
  }

  function start(options = {}) {
    return exclusive(
      () => startInternal(options)
    );
  }

  function crash() {
    return exclusive(async () => {
      if (!isRunning()) {
        throw new Error(
          'Cannot crash a process that is not running'
        );
      }

      const started = performance.now();

      const result = await terminateInternal(
        'controlled_crash'
      );

      crashCount++;

      const terminationTimeMs =
        performance.now() - started;

      emit('controlled_crash_completed', {
        pid: result.pid,
        terminationTimeMs,
      });

      return {
        ...result,
        terminationTimeMs,
      };
    });
  }

  function restart(options = {}) {
    return exclusive(async () => {
      if (child) {
        throw new Error(
          'Restart requires a stopped process'
        );
      }

      const started = performance.now();

      emit('process_restart_started');

      const result = await startInternal(options);

      restartCount++;

      const recoveryTimeMs =
        performance.now() - started;

      emit('process_restart_completed', {
        pid: result.pid,
        recoveryTimeMs,
      });

      return {
        ...result,
        recoveryTimeMs,
      };
    });
  }

  function stop() {
    return exclusive(
      () => terminateInternal('supervisor_stop')
    );
  }

  return {
    start,
    waitForHealthy,
    crash,
    restart,
    stop,
    getState,
  };
}

module.exports = {
  LIMITS,
  validateHealthUrl,
  createProcessSupervisor,
};