'use strict';

const { performance } = require('node:perf_hooks');

const {
  createWorkloadPlan,
} = require('./seeded-workload');

const {
  executeWorkload,
} = require('./workload-executor');

const {
  summarizeStage,
} = require('./experiment-runner');

const {
  createCrashController,
} = require('./crash-controller');

const STAGES = Object.freeze([
  'normal',
  'fault',
  'recovery',
]);

function createCrashExperimentPlan({
  seed = 42,
  rps = 2,
  stageDurationSeconds = 60,
} = {}) {
  if (
    !Number.isInteger(stageDurationSeconds) ||
    stageDurationSeconds < 1 ||
    stageDurationSeconds > 75
  ) {
    throw new Error('Invalid stage duration');
  }

  const workload = createWorkloadPlan({
    seed,
    rps,
    durationSeconds: stageDurationSeconds,
  });

  return {
    seed,
    rps,
    stageDurationSeconds,
    stages: [...STAGES],
    faultType: 'process_crash',
    downtimeMs:
      stageDurationSeconds * 1000 + 15000,
    totalPlannedRequests:
      workload.totalRequests * STAGES.length,
    inventoryDemand: Object.fromEntries(
      Object.entries(workload.inventoryDemand)
        .map(([product, quantity]) => [
          product,
          quantity * STAGES.length,
        ])
    ),
    workload,
  };
}

async function runCrashExperiment({
  experimentPlan,
  supervisor,
  gatewayClient,
  maxConcurrency = 8,
  requestTimeoutMs = 10000,
  signal,
  onEvent = () => {},
  onResult = () => {},
  executor = executeWorkload,
  controllerFactory = createCrashController,
} = {}) {
  if (
    !experimentPlan ||
    JSON.stringify(experimentPlan) !==
      JSON.stringify(
        createCrashExperimentPlan(experimentPlan)
      )
  ) {
    throw new Error('Invalid experiment plan');
  }

  if (
    !supervisor ||
    typeof supervisor.getState !== 'function' ||
    typeof supervisor.waitForHealthy !== 'function'
  ) {
    throw new Error('Invalid process supervisor');
  }

  if (
    !gatewayClient ||
    typeof gatewayClient.executeRequest !== 'function'
  ) {
    throw new Error('Invalid gateway client');
  }

  if (
    typeof executor !== 'function' ||
    typeof controllerFactory !== 'function' ||
    typeof onEvent !== 'function' ||
    typeof onResult !== 'function'
  ) {
    throw new Error('Invalid experiment callback');
  }

  signal?.throwIfAborted();

  const internalAbort = new AbortController();

  const experimentSignal = signal
    ? AbortSignal.any([
        signal,
        internalAbort.signal,
      ])
    : internalAbort.signal;

  const startedAt = new Date().toISOString();

  const stages = {};

  let recordedRequests = 0;
  let currentStage = 'transition';
  let crashResult = null;
  let crashPromise = null;
  let faultWindowVerified = false;
  let evidenceFailure = null;
  let failure = null;
  let recoveryStartedMono = null;
  let businessRecoveryTimeMs = null;
  let businessRecoveredAt = null;

  function recordEvidence(callback, data) {
    try {
      callback(data);
    } catch (error) {
      evidenceFailure = String(
        error?.message ?? error
      );

      internalAbort.abort(error);
    }
  }

  function emit(type, details = {}) {
    recordEvidence(onEvent, {
      type,
      timestamp: new Date().toISOString(),
      ...details,
    });
  }

  async function runStage(stage) {
    experimentSignal.throwIfAborted();

    currentStage = stage;

    emit('stage_started', {
      stage,
      planHash: experimentPlan.workload.planHash,
    });

    const execution = await executor({
      plan: experimentPlan.workload,

      executeRequest: (request, context) =>
        gatewayClient.executeRequest(
          request,
          context
        ),

      maxConcurrency,
      requestTimeoutMs,
      signal: experimentSignal,

      onResult(result) {
        recordedRequests++;

        const record = {
          ...result,
          stage,
          experimentRequestId:
            `${stage}:${result.requestId}`,
          recordedAt: new Date().toISOString(),
        };

        if (
          stage === 'recovery' &&
          businessRecoveryTimeMs === null &&
          result.operation === 'create_order' &&
          result.outcome === 'response' &&
          result.statusCode === 201
        ) {
          businessRecoveryTimeMs =
            performance.now() -
            recoveryStartedMono;

          businessRecoveredAt =
            record.recordedAt;
        }

        recordEvidence(onResult, record);
      },
    });

    stages[stage] = summarizeStage(execution);

    currentStage = 'transition';

    emit('stage_finished', {
      stage,
      recordedRequests:
        execution.recordedRequests,
      interrupted: execution.interrupted,
    });

    if (
      execution.interrupted ||
      execution.recordedRequests !==
        experimentPlan.workload.totalRequests
    ) {
      throw new Error(
        `Incomplete ${stage} workload`
      );
    }

    experimentSignal.throwIfAborted();

    return execution;
  }

  let resolveDown;

  const downReady = new Promise(resolve => {
    resolveDown = resolve;
  });

  const controller = controllerFactory({
    supervisor,

    onEvent(event) {
      recordEvidence(onEvent, event);

      if (
        event.type === 'crash_downtime_started'
      ) {
        resolveDown(true);
      }

      if (
        event.type === 'crash_recovery_attempt' &&
        currentStage === 'fault'
      ) {
        internalAbort.abort(
          new Error(
            'Recovery began before fault workload completed'
          )
        );
      }
    },
  });

  try {
    if (!supervisor.getState().running) {
      throw new Error(
        'Supervised service must be running'
      );
    }

    const health =
      await supervisor.waitForHealthy({
        signal: experimentSignal,
      });

    if (health?.healthy !== true) {
      throw new Error(
        'Initial service health check failed'
      );
    }

    emit('experiment_started', {
      faultType: 'process_crash',
      planHash: experimentPlan.workload.planHash,
    });

    await runStage('normal');

    crashPromise = Promise.resolve(
      controller.runCrash({
        downtimeMs: experimentPlan.downtimeMs,
        signal: experimentSignal,
      })
    ).then(
      result => {
        crashResult = result;
        resolveDown(false);
        return result;
      },
      error => {
        resolveDown(false);
        return {
          completed: false,
          recovered: false,
          failure: String(
            error?.message ?? error
          ),
        };
      }
    );

    const processDown = await downReady;

    if (
      !processDown ||
      supervisor.getState().running
    ) {
      throw new Error(
        'Controlled process downtime not confirmed'
      );
    }

    await runStage('fault');

    if (supervisor.getState().running) {
      throw new Error(
        'Process recovered before fault stage ended'
      );
    }

    faultWindowVerified = true;

    crashResult = await crashPromise;

    if (
      !crashResult.completed ||
      !crashResult.recovered
    ) {
      throw new Error(
        'Crash recovery did not complete successfully'
      );
    }

    experimentSignal.throwIfAborted();

    const recoveredHealth =
      await supervisor.waitForHealthy({
        signal: experimentSignal,
      });

    if (recoveredHealth?.healthy !== true) {
      throw new Error(
        'Post-restart health verification failed'
      );
    }

    recoveryStartedMono = performance.now();

    await runStage('recovery');

  } catch (error) {
    failure = String(
      error?.message ?? error
    );

    internalAbort.abort(error);

  } finally {
    currentStage = 'transition';

    // Wait for cancellation-independent recovery
    // before allowing the experiment to finish.
    if (crashPromise) {
      crashResult = await crashPromise;
    }
  }

  const finalProcessState =
    supervisor.getState();

  const completed = Boolean(
    !failure &&
    !evidenceFailure &&
    !experimentSignal.aborted &&
    faultWindowVerified &&
    crashResult?.completed &&
    crashResult?.recovered &&
    finalProcessState.running &&
    finalProcessState.status === 'healthy' &&
    !finalProcessState.eventFailure &&
    Object.keys(stages).length === 3 &&
    recordedRequests ===
      experimentPlan.totalPlannedRequests
  );

  emit('experiment_finished', {
    completed,
    recordedRequests,
    recovered: crashResult?.recovered ?? false,
  });

  return {
    completed: completed && !evidenceFailure,
    startedAt,
    endedAt: new Date().toISOString(),
    faultType: 'process_crash',
    planHash: experimentPlan.workload.planHash,
    totalPlannedRequests:
      experimentPlan.totalPlannedRequests,
    recordedRequests,
    faultWindowVerified,
    interrupted: Boolean(signal?.aborted),
    businessRecoveryTimeMs,
    businessRecoveredAt,
    crash: crashResult,
    finalProcessState,
    failure,
    evidenceFailure,
    stages,
  };
}

module.exports = {
  STAGES,
  createCrashExperimentPlan,
  runCrashExperiment,
};