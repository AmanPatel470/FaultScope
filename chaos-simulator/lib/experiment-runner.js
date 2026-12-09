'use strict';

const { performance } = require('node:perf_hooks');

const {
  createWorkloadPlan,
} = require('./seeded-workload');

const {
  executeWorkload,
} = require('./workload-executor');

const {
  LIMITS,
  FAULT_TYPES,
} = require('./fault-controller');

const STAGES = Object.freeze([
  'normal',
  'fault',
  'recovery',
]);

function createExperimentPlan({
  seed = 42,
  rps = 2,
  stageDurationSeconds = 60,
  faultType = 'latency',
  delayMs = 500,
} = {}) {
  if (
    !Number.isInteger(stageDurationSeconds) ||
    stageDurationSeconds < 1 ||
    stageDurationSeconds > 90
  ) {
    throw new Error('Invalid stage duration');
  }

  if (!FAULT_TYPES.includes(faultType)) {
    throw new Error('Unsupported experiment fault');
  }

  if (faultType === 'http_500') {
    if (delayMs !== 0) {
      throw new Error(
        'HTTP 500 faults cannot specify a delay'
      );
    }
  } else if (
    !Number.isInteger(delayMs) ||
    delayMs < 1 ||
    delayMs > LIMITS.maxDelayMs
  ) {
    throw new Error('Invalid experiment delay');
  }

  const faultDurationMs =
    stageDurationSeconds * 1000 + 20000;

  if (faultDurationMs > LIMITS.maxDurationMs) {
    throw new Error('Fault duration exceeds safety limit');
  }

  const workload = createWorkloadPlan({
    seed,
    rps,
    durationSeconds: stageDurationSeconds,
  });

  const inventoryDemand = Object.fromEntries(
    Object.entries(workload.inventoryDemand).map(
      ([productId, quantity]) => [
        productId,
        quantity * STAGES.length,
      ]
    )
  );

  return {
    seed,
    rps,
    stageDurationSeconds,
    stages: [...STAGES],
    totalPlannedRequests:
      workload.totalRequests * STAGES.length,
    inventoryDemand,
    fault: {
      type: faultType,
      durationMs: faultDurationMs,
      delayMs,
    },
    workload,
  };
}

function summarizeStage(execution) {
  const {
    results,
    ...summary
  } = execution;

  const successfulResponses = results.filter(
    result =>
      result.outcome === 'response' &&
      result.statusCode >= 200 &&
      result.statusCode < 300
  ).length;

  const orderCreations = results.filter(
    result => result.operation === 'create_order'
  );

  const successfulOrders = orderCreations.filter(
    result =>
      result.outcome === 'response' &&
      result.statusCode === 201
  ).length;

  const responseLatencies = results
    .filter(result => result.outcome === 'response')
    .map(result => result.latencyMs)
    .filter(Number.isFinite)
    .sort((a, b) => a - b);

  function percentile(p) {
    if (!responseLatencies.length) {
      return null;
    }

    const index = Math.max(
      0,
      Math.ceil(
        responseLatencies.length * p
      ) - 1
    );

    return responseLatencies[index];
  }

  return {
    ...summary,
    successfulResponses,
    plannedSuccessRate:
      successfulResponses /
      execution.plannedRequests,
    plannedOrderCreations: orderCreations.length,
    successfulOrders,
    responseLatency: {
      count: responseLatencies.length,
      meanMs: responseLatencies.length
        ? responseLatencies.reduce(
            (sum, value) => sum + value,
            0
          ) / responseLatencies.length
        : null,
      p50Ms: percentile(0.50),
      p95Ms: percentile(0.95),
      p99Ms: percentile(0.99),
    },
  };
}

async function runExperiment({
  experimentPlan,
  faultClient,
  gatewayClient,
  maxConcurrency = 8,
  requestTimeoutMs = 10000,
  signal,
  onEvent = () => {},
  onResult = () => {},
  executor = executeWorkload,
} = {}) {
  if (!experimentPlan?.workload) {
    throw new Error('Experiment plan is required');
  }

  if (
    !faultClient ||
    typeof faultClient.status !== 'function' ||
    typeof faultClient.activate !== 'function' ||
    typeof faultClient.clear !== 'function' ||
    typeof faultClient.getState !== 'function'
  ) {
    throw new Error('Fault client is required');
  }

  if (
    !gatewayClient ||
    typeof gatewayClient.executeRequest !== 'function'
  ) {
    throw new Error('Gateway client is required');
  }

  const verifiedPlan = createExperimentPlan({
    seed: experimentPlan.seed,
    rps: experimentPlan.rps,
    stageDurationSeconds:
      experimentPlan.stageDurationSeconds,
    faultType: experimentPlan.fault.type,
    delayMs: experimentPlan.fault.delayMs,
  });

  if (
    JSON.stringify(experimentPlan) !==
    JSON.stringify(verifiedPlan)
  ) {
    throw new Error(
      'Experiment plan failed integrity validation'
    );
  }

  const startedAt = new Date().toISOString();
  const stageSummaries = [];

  let cleanupVerified = false;
  let cleanupRequired = false;
  let cleanupStartedMono = null;
  let recoveryTimeMs = null;
  let recoveryObservedAt = null;
  let faultWindowVerified = false;
  let failure = null;
  let cleanupFailure = null;

  function emit(type, details = {}) {
    onEvent({
      type,
      timestamp: new Date().toISOString(),
      ...details,
    });
  }

  function checkCancellation() {
    signal?.throwIfAborted();
  }

  function sameFault(actual, expected) {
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

  async function runStage(stage) {
    checkCancellation();

    emit('stage_started', {
      stage,
      planHash: verifiedPlan.workload.planHash,
    });

    const execution = await executor({
      plan: verifiedPlan.workload,
      maxConcurrency,
      requestTimeoutMs,
      signal,

      executeRequest: (request, context) =>
        gatewayClient.executeRequest(
          request,
          context
        ),

      onResult(result) {
        if (
          stage === 'recovery' &&
          recoveryTimeMs === null &&
          result.operation === 'create_order' &&
          result.outcome === 'response' &&
          result.statusCode === 201
        ) {
          recoveryTimeMs =
            performance.now() -
            cleanupStartedMono;

          recoveryObservedAt =
            new Date().toISOString();
        }

        onResult({
          ...result,
          stage,
          experimentRequestId:
            `${stage}:${result.requestId}`,
          recordedAt: new Date().toISOString(),
        });
      },
    });

    const summary = {
      stage,
      ...summarizeStage(execution),
    };

    stageSummaries.push(summary);

    emit('stage_finished', {
      stage,
      plannedRequests: execution.plannedRequests,
      recordedRequests: execution.recordedRequests,
      interrupted: execution.interrupted,
    });

    if (
      execution.interrupted ||
      execution.recordedRequests !==
        verifiedPlan.workload.totalRequests
    ) {
      throw new Error(
        `Incomplete workload stage: ${stage}`
      );
    }

    checkCancellation();

    return summary;
  }

  try {
    checkCancellation();

    const initial = await faultClient.status();

    if (initial.activeFault !== null) {
      throw new Error(
        'Experiment requires an inactive fault controller'
      );
    }

    emit('experiment_started', {
      fault: verifiedPlan.fault,
      seed: verifiedPlan.seed,
    });

    await runStage('normal');

    checkCancellation();

    cleanupRequired = true;

    emit('fault_activation_started');

    const activeFault = await faultClient.activate(
      verifiedPlan.fault
    );

    emit('fault_activated', {
      activeFault,
    });

    checkCancellation();

    await runStage('fault');

    const finalFaultStatus =
      await faultClient.status();

    faultWindowVerified = sameFault(
      finalFaultStatus.activeFault,
      activeFault
    );

    if (!faultWindowVerified) {
      throw new Error(
        'Fault was not active at the end of the fault stage'
      );
    }

    cleanupStartedMono = performance.now();

    emit('fault_cleanup_started');

    const cleanup = await faultClient.clear();

    cleanupVerified =
      cleanup.cleanupVerified === true;

    if (!cleanupVerified) {
      throw new Error(
        'Fault cleanup could not be verified'
      );
    }

    cleanupRequired = false;

    emit('fault_cleared', cleanup);

    await runStage('recovery');

    const finalStatus = await faultClient.status();

    if (finalStatus.activeFault !== null) {
      cleanupVerified = false;

      throw new Error(
        'Unexpected active fault after recovery'
      );
    }
  } catch (error) {
    failure = String(error?.message ?? error);
  } finally {
    if (cleanupRequired) {
      try {
        const cleanup = await faultClient.clear();

        cleanupVerified =
          cleanup.cleanupVerified === true;

        if (!cleanupVerified) {
          cleanupFailure =
            'Emergency cleanup was not verified';
        }
      } catch (error) {
        cleanupFailure =
          String(error?.message ?? error);
      }
    }
  }

  const state = faultClient.getState();

  const completed = Boolean(
    !failure &&
    !cleanupFailure &&
    !signal?.aborted &&
    cleanupVerified &&
    faultWindowVerified &&
    stageSummaries.length === STAGES.length
  );

  const summary = {
    completed,
    startedAt,
    endedAt: new Date().toISOString(),
    fault: verifiedPlan.fault,
    planHash: verifiedPlan.workload.planHash,
    totalPlannedRequests:
      verifiedPlan.totalPlannedRequests,
    recordedRequests: stageSummaries.reduce(
      (sum, stage) =>
        sum + stage.recordedRequests,
      0
    ),
    interrupted: signal?.aborted ?? false,
    cleanupVerified,
    faultWindowVerified,
    activationUncertain:
      state.activationUncertain,
    recoveryTimeMs,
    recoveryObservedAt,
    failure,
    cleanupFailure,
    stages: stageSummaries,
  };

  emit('experiment_finished', {
    completed,
    cleanupVerified,
    faultWindowVerified,
    failure,
    cleanupFailure,
  });

  return summary;
}

module.exports = {
  STAGES,
  createExperimentPlan,
  summarizeStage,
  runExperiment,
};