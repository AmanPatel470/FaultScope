'use strict';

const { performance } = require('node:perf_hooks');
const {
    setTimeout: sleep
} = require('node:timers/promises');

const {
    createWorkloadPlan
} = require('./seeded-workload');

const EXECUTOR_LIMITS = Object.freeze({
    maxConcurrency: 32,
    maxRequestTimeoutMs: 30000,
    maxScheduleLagMs: 5000
});

function validateInteger(value, name, min, max) {
    if (
        !Number.isInteger(value) ||
        value < min ||
        value > max
    ) {
        throw new RangeError(`Invalid ${name}`);
    }
}

function validatePlan(plan) {
    if (!plan || typeof plan !== 'object') {
        throw new TypeError('A workload plan is required');
    }

    const expected = createWorkloadPlan({
        seed: plan.seed,
        rps: plan.rps,
        durationSeconds: plan.durationSeconds
    });

    if (
        JSON.stringify(plan) !==
        JSON.stringify(expected)
    ) {
        throw new Error(
            'Workload plan failed integrity validation'
        );
    }

    return expected;
}

async function executeWorkload({
    plan,
    executeRequest,
    maxConcurrency = 8,
    requestTimeoutMs = 10000,
    maxScheduleLagMs = 100,
    signal,
    onResult = () => {}
} = {}) {
    const verifiedPlan = validatePlan(plan);

    if (typeof executeRequest !== 'function') {
        throw new TypeError(
            'executeRequest must be a function'
        );
    }

    if (typeof onResult !== 'function') {
        throw new TypeError(
            'onResult must be a function'
        );
    }

    validateInteger(
        maxConcurrency,
        'concurrency',
        1,
        EXECUTOR_LIMITS.maxConcurrency
    );

    validateInteger(
        requestTimeoutMs,
        'request timeout',
        1,
        EXECUTOR_LIMITS.maxRequestTimeoutMs
    );

    validateInteger(
        maxScheduleLagMs,
        'schedule lag',
        0,
        EXECUTOR_LIMITS.maxScheduleLagMs
    );

    const active = new Set();
    const results = new Map();

    const startedAt = new Date().toISOString();
    const startedMono = performance.now();

    let peakConcurrency = 0;
    let evidenceError = null;

    function elapsedMs() {
        return performance.now() - startedMono;
    }

    function record(result) {
        if (results.has(result.requestId)) {
            throw new Error(
                `Duplicate result: ${result.requestId}`
            );
        }

        results.set(result.requestId, result);

        try {
            onResult(result);
        } catch (error) {
            evidenceError ??= error;
        }
    }

    function skip(request, reason) {
        record({
            requestId: request.requestId,
            operation: request.operation,
            scheduledOffsetMs:
                request.scheduledOffsetMs,
            outcome: 'skipped',
            reason,
            startedAt: null,
            latencyMs: null,
            statusCode: null
        });
    }

    function launch(request) {
        const requestStartedMono = performance.now();

        const requestStartedAt =
            new Date().toISOString();

        const actualOffsetMs = elapsedMs();

        const timeoutSignal =
            AbortSignal.timeout(requestTimeoutMs);

        const requestSignal = signal
            ? AbortSignal.any([
                signal,
                timeoutSignal
            ])
            : timeoutSignal;

        const task = Promise.resolve()
            .then(async () => {
                let response;

                try {
                    requestSignal.throwIfAborted();

                    response = await executeRequest(
                        { ...request },
                        {
                            signal: requestSignal,
                            results: new Map(results)
                        }
                    );

                    requestSignal.throwIfAborted();

                    if (
                        !response ||
                        !Number.isInteger(
                            response.statusCode
                        ) ||
                        response.statusCode < 100 ||
                        response.statusCode > 599
                    ) {
                        throw new Error(
                            'Invalid executor response'
                        );
                    }

                } catch (error) {
                    if (
    error?.code ===
    'ORDER_REFERENCE_UNAVAILABLE'
) {
    skip(
        request,
        'order_reference_unavailable'
    );

    return;
}
                    record({
                        requestId: request.requestId,
                        operation: request.operation,
                        scheduledOffsetMs:
                            request.scheduledOffsetMs,
                        actualOffsetMs,
                        scheduleLagMs:
                            actualOffsetMs -
                            request.scheduledOffsetMs,
                        startedAt: requestStartedAt,
                        latencyMs:
                            performance.now() -
                            requestStartedMono,
                        outcome: signal?.aborted
                            ? 'cancelled'
                            : timeoutSignal.aborted
                                ? 'timeout'
                                : 'error',
                        statusCode: null,
                        errorCode: error?.code ?? null,
                        error: String(
                            error?.message ?? error
                        )
                    });

                    return;
                }

                record({
                    requestId: request.requestId,
                    operation: request.operation,
                    scheduledOffsetMs:
                        request.scheduledOffsetMs,
                    actualOffsetMs,
                    scheduleLagMs:
                        actualOffsetMs -
                        request.scheduledOffsetMs,
                    startedAt: requestStartedAt,
                    latencyMs:
                        performance.now() -
                        requestStartedMono,
                    outcome: 'response',
                    statusCode: response.statusCode,
                    data: response.data ?? null
                });
            });

        active.add(task);

        peakConcurrency = Math.max(
            peakConcurrency,
            active.size
        );

        task.then(
            () => active.delete(task),
            () => active.delete(task)
        );
    }

    let previousLaunchOffset = -Infinity;

    const minimumSpacingMs =
        Math.floor(1000 / verifiedPlan.rps);

    for (const request of verifiedPlan.requests) {
        if (evidenceError) {
            skip(request, 'evidence_failure');
            continue;
        }

        if (signal?.aborted) {
            skip(request, 'cancelled');
            continue;
        }

        const waitMs =
            request.scheduledOffsetMs - elapsedMs();

        if (waitMs > 0) {
            try {
                await sleep(
                    Math.ceil(waitMs),
                    undefined,
                    { signal }
                );
            } catch (error) {
                if (!signal?.aborted) {
                    throw error;
                }
            }
        }

        if (signal?.aborted) {
            skip(request, 'cancelled');
            continue;
        }

        if (evidenceError) {
            skip(request, 'evidence_failure');
            continue;
        }

        const currentOffset = elapsedMs();

        const lagMs =
            currentOffset -
            request.scheduledOffsetMs;

        if (lagMs > maxScheduleLagMs) {
            skip(request, 'schedule_deadline_missed');
            continue;
        }

        if (active.size >= maxConcurrency) {
            skip(request, 'concurrency_limit');
            continue;
        }

        if (
            currentOffset - previousLaunchOffset <
            minimumSpacingMs / 2
        ) {
            skip(request, 'catch_up_prevented');
            continue;
        }

        previousLaunchOffset = currentOffset;

        launch(request);
    }

    await Promise.allSettled([...active]);

    const remainingMs =
        verifiedPlan.durationSeconds * 1000 -
        elapsedMs();

    if (
        remainingMs > 0 &&
        !signal?.aborted &&
        !evidenceError
    ) {
        try {
            await sleep(
                Math.ceil(remainingMs),
                undefined,
                { signal }
            );
        } catch (error) {
            if (!signal?.aborted) {
                throw error;
            }
        }
    }

    if (evidenceError) {
        throw new Error(
            'Workload evidence recording failed',
            { cause: evidenceError }
        );
    }

    const orderedResults = [...results.values()]
        .sort((a, b) =>
            a.requestId - b.requestId
        );

    const outcomeCounts = {
        response: 0,
        timeout: 0,
        error: 0,
        cancelled: 0,
        skipped: 0
    };

    const statusCounts = {};
    const skipReasons = {};

    for (const result of orderedResults) {
        outcomeCounts[result.outcome]++;

        if (result.statusCode !== null) {
            const key = String(result.statusCode);

            statusCounts[key] =
                (statusCounts[key] ?? 0) + 1;
        }

        if (result.outcome === 'skipped') {
            skipReasons[result.reason] =
                (skipReasons[result.reason] ?? 0) + 1;
        }
    }

    return {
        planHash: verifiedPlan.planHash,
        startedAt,
        endedAt: new Date().toISOString(),
        elapsedMs: elapsedMs(),
        plannedRequests:
            verifiedPlan.totalRequests,
        recordedRequests:
            orderedResults.length,
        dispatchedRequests:
            orderedResults.length -
            outcomeCounts.skipped,
        peakConcurrency,
        maxConcurrency,
        requestTimeoutMs,
        maxScheduleLagMs,
        interrupted: signal?.aborted ?? false,
        outcomeCounts,
        statusCounts,
        skipReasons,
        results: orderedResults
    };
}

module.exports = {
    EXECUTOR_LIMITS,
    executeWorkload
};