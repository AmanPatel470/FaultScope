'use strict';

const {
  performance,
} = require('node:perf_hooks');

const {
  setTimeout: sleep,
} = require('node:timers/promises');

const {
  SERVICES,
} = require('./telemetry-collector');

const BASE_URL =
  'http://127.0.0.1:4000/api/anomaly/services';

const VALID_STAGES = Object.freeze([
  'normal',
  'fault',
  'recovery',
  'transition',
]);

function createAnomalyCollector({
  fetchImpl = globalThis.fetch,
  requestTimeoutMs = 5000,
} = {}) {
  if (typeof fetchImpl !== 'function') {
    throw new TypeError(
      'A fetch implementation is required'
    );
  }

  if (
    !Number.isInteger(requestTimeoutMs) ||
    requestTimeoutMs < 100 ||
    requestTimeoutMs > 10000
  ) {
    throw new Error(
      'Invalid anomaly request timeout'
    );
  }

  async function observeService({
    service,
    stage,
    signal,
  }) {
    if (!SERVICES.includes(service)) {
      throw new Error('Unknown service');
    }

    if (!VALID_STAGES.includes(stage)) {
      throw new Error('Invalid observation stage');
    }

    signal?.throwIfAborted();

    const requestedAt =
      new Date().toISOString();

    const startedMono = performance.now();

    const timeoutSignal =
      AbortSignal.timeout(requestTimeoutMs);

    const requestSignal = signal
      ? AbortSignal.any([
          signal,
          timeoutSignal,
        ])
      : timeoutSignal;

    try {
      const response = await fetchImpl(
        `${BASE_URL}/${encodeURIComponent(service)}`,
        {
          method: 'GET',
          redirect: 'error',
          signal: requestSignal,
        }
      );

      if (!response.ok) {
        throw new Error(
          `Anomaly endpoint returned HTTP ${response.status}`
        );
      }

      const data = await response.json();

      requestSignal.throwIfAborted();

      if (
        !data ||
        typeof data !== 'object' ||
        Array.isArray(data)
      ) {
        throw new Error(
          'Invalid anomaly response'
        );
      }

      return {
        service,
        stage,
        requestedAt,
        observedAt: new Date().toISOString(),
        collectionLatencyMs:
          performance.now() - startedMono,
        outcome: 'success',
        statusCode: response.status,
        data,
      };
    } catch (error) {
      signal?.throwIfAborted();

      return {
        service,
        stage,
        requestedAt,
        observedAt: new Date().toISOString(),
        collectionLatencyMs:
          performance.now() - startedMono,
        outcome: timeoutSignal.aborted
          ? 'timeout'
          : 'error',
        error: String(
          error?.message ?? error
        ),
        data: null,
      };
    }
  }

  async function collectSnapshot({
    stage,
    signal,
  }) {
    if (!VALID_STAGES.includes(stage)) {
      throw new Error(
        'Invalid observation stage'
      );
    }

    signal?.throwIfAborted();

    const startedAt =
      new Date().toISOString();

    const observations = await Promise.all(
      SERVICES.map(service =>
        observeService({
          service,
          stage,
          signal,
        })
      )
    );

    const successfulObservations =
      observations.filter(
        observation =>
          observation.outcome === 'success'
      ).length;

    return {
      stage,
      startedAt,
      endedAt: new Date().toISOString(),
      expectedObservations: SERVICES.length,
      successfulObservations,
      failedObservations:
        SERVICES.length -
        successfulObservations,
      observations,
    };
  }

  async function monitor({
    getStage,
    signal,
    intervalMs = 15000,
    onSnapshot = () => {},
  } = {}) {
    if (typeof getStage !== 'function') {
      throw new TypeError(
        'A stage provider is required'
      );
    }

    if (
      !signal ||
      typeof signal.throwIfAborted !== 'function'
    ) {
      throw new Error(
        'A cancellation signal is required'
      );
    }

    if (typeof onSnapshot !== 'function') {
      throw new TypeError(
        'A snapshot callback is required'
      );
    }

    if (
      !Number.isInteger(intervalMs) ||
      intervalMs < 5000 ||
      intervalMs > 60000
    ) {
      throw new Error(
        'Invalid observation interval'
      );
    }

    let snapshots = 0;
    let successfulObservations = 0;
    let failedObservations = 0;
    let transitionSnapshots = 0;

    while (!signal.aborted) {
      const cycleStartedMono =
        performance.now();

      const stageBefore = getStage();

      if (!VALID_STAGES.includes(stageBefore)) {
        throw new Error(
          'Invalid current experiment stage'
        );
      }

      try {
        const snapshot =
          await collectSnapshot({
            stage: stageBefore,
            signal,
          });

        const stageAfter = getStage();

        if (!VALID_STAGES.includes(stageAfter)) {
          throw new Error(
            'Invalid current experiment stage'
          );
        }

        const crossedStageBoundary =
          stageBefore !== stageAfter;

        const effectiveStage =
          crossedStageBoundary
            ? 'transition'
            : stageBefore;

        const labeledSnapshot = {
          ...snapshot,
          stage: effectiveStage,
          stageBefore,
          stageAfter,
          crossedStageBoundary,
          observations:
            snapshot.observations.map(
              observation => ({
                ...observation,
                stage: effectiveStage,
              })
            ),
        };

        // Await the callback so evidence-write
        // failures cannot silently disappear.
        await onSnapshot(labeledSnapshot);

        snapshots++;

        successfulObservations +=
          snapshot.successfulObservations;

        failedObservations +=
          snapshot.failedObservations;

        if (effectiveStage === 'transition') {
          transitionSnapshots++;
        }

        const elapsedMs =
          performance.now() -
          cycleStartedMono;

        const waitMs = Math.max(
          0,
          intervalMs - elapsedMs
        );

        if (waitMs > 0) {
          await sleep(
            Math.ceil(waitMs),
            undefined,
            { signal }
          );
        }
      } catch (error) {
        if (
          signal.aborted &&
          (
            error === signal.reason ||
            error?.name === 'AbortError'
          )
        ) {
          break;
        }

        throw error;
      }
    }

    return {
      snapshots,
      successfulObservations,
      failedObservations,
      transitionSnapshots,
      stopped: signal.aborted,
    };
  }

  return {
    observeService,
    collectSnapshot,
    monitor,
  };
}

module.exports = {
  VALID_STAGES,
  createAnomalyCollector,
};