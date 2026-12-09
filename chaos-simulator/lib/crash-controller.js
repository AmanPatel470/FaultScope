'use strict';

const { performance } = require('node:perf_hooks');
const { setTimeout: sleep } = require('node:timers/promises');

const LIMITS = Object.freeze({
  minDowntimeMs: 100,
  maxDowntimeMs: 90000,
  maxRestartAttempts: 3,
  maxRetryDelayMs: 5000,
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

function createCrashController({
  supervisor,
  maxRestartAttempts = 3,
  retryDelayMs = 1000,
  onEvent = () => {},
} = {}) {
  const requiredMethods = [
    'getState',
    'waitForHealthy',
    'crash',
    'restart',
    'stop',
  ];

  if (
    !supervisor ||
    requiredMethods.some(
      method => typeof supervisor[method] !== 'function'
    )
  ) {
    throw new Error('Invalid process supervisor');
  }

  validateInteger(
    maxRestartAttempts,
    1,
    LIMITS.maxRestartAttempts,
    'restart attempts'
  );

  validateInteger(
    retryDelayMs,
    0,
    LIMITS.maxRetryDelayMs,
    'retry delay'
  );

  if (typeof onEvent !== 'function') {
    throw new Error('Invalid event callback');
  }

  let busy = false;
  let status = 'idle';
  let lastResult = null;
  let eventFailure = null;

  function emit(type, details = {}) {
    try {
      onEvent({
        type,
        timestamp: new Date().toISOString(),
        ...details,
      });
    } catch (error) {
      eventFailure = String(
        error?.message ?? error
      );
    }
  }

  function getState() {
    return {
      busy,
      status,
      eventFailure,
      lastResult: lastResult
        ? structuredClone(lastResult)
        : null,
    };
  }

  async function recover() {
    const started = performance.now();
    const errors = [];

    status = 'recovering';

    for (
      let attempt = 1;
      attempt <= maxRestartAttempts;
      attempt++
    ) {
      emit('crash_recovery_attempt', {
        attempt,
        maxRestartAttempts,
      });

      try {
        let result;

        if (supervisor.getState().running) {
          result = await supervisor.waitForHealthy();
        } else {
          result = await supervisor.restart();
        }

        if (
          result?.healthy !== true ||
          !supervisor.getState().running
        ) {
          throw new Error(
            'Recovery health verification failed'
          );
        }

        const recoveryTimeMs =
          performance.now() - started;

        emit('crash_recovery_succeeded', {
          attempt,
          pid: result.pid,
          recoveryTimeMs,
        });

        return {
          recovered: true,
          attempts: attempt,
          recoveryTimeMs,
          pid: result.pid,
          errors,
        };

      } catch (error) {
        const message = String(
          error?.message ?? error
        );

        errors.push({
          attempt,
          error: message,
        });

        emit('crash_recovery_attempt_failed', {
          attempt,
          error: message,
        });

        if (attempt < maxRestartAttempts) {
          try {
            await supervisor.stop();
          } catch (cleanupError) {
            errors.push({
              attempt,
              error: String(
                cleanupError?.message ??
                cleanupError
              ),
              operation: 'cleanup',
            });
          }

          await sleep(retryDelayMs);
        }
      }
    }

    emit('crash_recovery_failed', {
      attempts: maxRestartAttempts,
    });

    return {
      recovered: false,
      attempts: maxRestartAttempts,
      recoveryTimeMs: null,
      pid: null,
      errors,
    };
  }

  async function runCrash({
    downtimeMs = 60000,
    signal,
  } = {}) {
    validateInteger(
      downtimeMs,
      LIMITS.minDowntimeMs,
      LIMITS.maxDowntimeMs,
      'downtime'
    );

    if (busy) {
      throw new Error(
        'Another crash experiment is in progress'
      );
    }

    signal?.throwIfAborted();

    if (!supervisor.getState().running) {
      throw new Error(
        'Crash requires a running supervised process'
      );
    }

    busy = true;
    status = 'preparing';
    eventFailure = null;
    lastResult = null;

    const startedAt = new Date().toISOString();

    let crashAttempted = false;
    let crashConfirmed = false;
    let crashStartedAt = null;
    let processExitedAt = null;
    let exitMono = null;
    let recoveryStartedAt = null;
    let recoveredAt = null;
    let actualDowntimeMs = null;
    let intentionalDowntimeMs = null;
    let recovery = null;
    let failure = null;

    try {
      const health = await supervisor.waitForHealthy({
        signal,
      });

      if (health?.healthy !== true) {
        throw new Error(
          'Pre-crash health verification failed'
        );
      }

      signal?.throwIfAborted();

      if (eventFailure) {
        throw new Error(eventFailure);
      }

      emit('crash_experiment_started', {
        downtimeMs,
        originalPid: supervisor.getState().pid,
      });

      if (eventFailure) {
        throw new Error(eventFailure);
      }

      status = 'crashing';
      crashAttempted = true;
      crashStartedAt = new Date().toISOString();

      const crashResult = await supervisor.crash();

      if (
        crashResult?.stopped !== true ||
        supervisor.getState().running
      ) {
        throw new Error(
          'Process termination could not be verified'
        );
      }

      crashConfirmed = true;
      processExitedAt = new Date().toISOString();
      exitMono = performance.now();

      status = 'down';

      emit('crash_downtime_started', {
        downtimeMs,
        previousPid: crashResult.pid,
      });

      if (eventFailure) {
        throw new Error(eventFailure);
      }

      await sleep(
        downtimeMs,
        undefined,
        { signal }
      );

      if (supervisor.getState().running) {
        throw new Error(
          'Process restarted unexpectedly during downtime'
        );
      }

      emit('crash_downtime_finished');

    } catch (error) {
      failure = String(
        error?.message ?? error
      );

      emit('crash_experiment_interrupted', {
        error: failure,
      });

    } finally {
      try {
        // Recovery deliberately does not use the
        // experiment's cancellation signal.
        if (crashAttempted) {
          recoveryStartedAt =
            new Date().toISOString();

          if (exitMono !== null) {
            intentionalDowntimeMs =
              performance.now() - exitMono;
          }

          recovery = await recover();

          if (recovery.recovered) {
            recoveredAt =
              new Date().toISOString();

            if (exitMono !== null) {
              actualDowntimeMs =
                performance.now() - exitMono;
            }
          }
        }

      } catch (error) {
        recovery = {
          recovered: false,
          attempts: null,
          recoveryTimeMs: null,
          pid: null,
          errors: [{
            error: String(
              error?.message ?? error
            ),
          }],
        };

      } finally {
        busy = false;
      }
    }

    const completed = Boolean(
      crashConfirmed &&
      recovery?.recovered &&
      !failure &&
      !eventFailure &&
      !signal?.aborted
    );

    status = completed
      ? 'completed'
      : 'failed';

    emit('crash_experiment_finished', {
      completed,
      recovered: recovery?.recovered ?? false,
    });

    lastResult = {
      completed: completed && !eventFailure,
      startedAt,
      endedAt: new Date().toISOString(),
      crashStartedAt,
      processExitedAt,
      recoveryStartedAt,
      recoveredAt,
      requestedDowntimeMs: downtimeMs,
      intentionalDowntimeMs,
      actualDowntimeMs,
      crashAttempted,
      crashConfirmed,
      interrupted: Boolean(signal?.aborted),
      recovered: recovery?.recovered ?? false,
      recovery,
      failure,
      eventFailure,
      finalProcessState: supervisor.getState(),
    };

    status = lastResult.completed
      ? 'completed'
      : 'failed';

    return structuredClone(lastResult);
  }

  return {
    runCrash,
    getState,
  };
}

module.exports = {
  LIMITS,
  createCrashController,
};