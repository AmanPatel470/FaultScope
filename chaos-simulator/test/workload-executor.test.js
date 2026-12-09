'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

const {
    setTimeout: sleep
} = require('node:timers/promises');

const {
    createWorkloadPlan
} = require('../lib/seeded-workload');

const {
    EXECUTOR_LIMITS,
    executeWorkload
} = require('../lib/workload-executor');

function makePlan(overrides = {}) {
    return createWorkloadPlan({
        seed: 42,
        rps: 5,
        durationSeconds: 1,
        ...overrides
    });
}

async function success() {
    return {
        statusCode: 200
    };
}

test('executor records every planned request', async () => {
    const plan = makePlan();

    const summary = await executeWorkload({
        plan,
        executeRequest: success
    });

    assert.equal(summary.plannedRequests, 5);
    assert.equal(summary.recordedRequests, 5);
    assert.equal(summary.outcomeCounts.response, 5);
    assert.equal(summary.statusCounts['200'], 5);
    assert.equal(summary.planHash, plan.planHash);
});

test('executor preserves planned request identifiers', async () => {
    const plan = makePlan();

    const summary = await executeWorkload({
        plan,
        executeRequest: success
    });

    assert.deepEqual(
        summary.results.map(r => r.requestId),
        plan.requests.map(r => r.requestId)
    );
});

test('executor rejects modified workload plans', async () => {
    const plan = makePlan();

    plan.requests[0].quantity = 999;

    await assert.rejects(
        executeWorkload({
            plan,
            executeRequest: success
        }),
        /integrity validation/
    );
});

test('executor rejects missing request handler', async () => {
    await assert.rejects(
        executeWorkload({
            plan: makePlan()
        }),
        TypeError
    );
});

test('executor rejects invalid concurrency', async () => {
    for (const maxConcurrency of [
        0,
        -1,
        1.5,
        EXECUTOR_LIMITS.maxConcurrency + 1
    ]) {
        await assert.rejects(
            executeWorkload({
                plan: makePlan(),
                executeRequest: success,
                maxConcurrency
            }),
            RangeError
        );
    }
});

test('executor rejects invalid request timeout', async () => {
    await assert.rejects(
        executeWorkload({
            plan: makePlan(),
            executeRequest: success,
            requestTimeoutMs: 0
        }),
        RangeError
    );
});

test('executor rejects invalid schedule lag', async () => {
    await assert.rejects(
        executeWorkload({
            plan: makePlan(),
            executeRequest: success,
            maxScheduleLagMs: -1
        }),
        RangeError
    );
});

test('executor never exceeds concurrency limit', async () => {
    let active = 0;
    let peak = 0;

    const summary = await executeWorkload({
        plan: makePlan({ rps: 20 }),
        maxConcurrency: 2,

        executeRequest: async (request, { signal }) => {
            active++;
            peak = Math.max(peak, active);

            try {
                await sleep(180, undefined, { signal });

                return {
                    statusCode: 200
                };
            } finally {
                active--;
            }
        }
    });

    assert.ok(peak <= 2);
    assert.ok(summary.peakConcurrency <= 2);
    assert.ok(summary.outcomeCounts.skipped > 0);
    assert.ok(summary.skipReasons.concurrency_limit > 0);

    assert.equal(summary.recordedRequests, 20);
    assert.equal(active, 0);
});

test('HTTP 500 is recorded as an HTTP response', async () => {
    const summary = await executeWorkload({
        plan: makePlan(),

        executeRequest: async () => ({
            statusCode: 500,
            data: {
                code: 'CHAOS_INJECTED_FAILURE'
            }
        })
    });

    assert.equal(summary.outcomeCounts.response, 5);
    assert.equal(summary.outcomeCounts.error, 0);
    assert.equal(summary.statusCounts['500'], 5);
});

test('transport failures are recorded as errors', async () => {
    const summary = await executeWorkload({
        plan: makePlan(),

        executeRequest: async () => {
            throw new Error('Connection refused');
        }
    });

    assert.equal(summary.outcomeCounts.error, 5);

    for (const result of summary.results) {
        assert.equal(result.statusCode, null);
        assert.match(result.error, /Connection refused/);
    }
});

test('slow requests receive timeout cancellation', async () => {
    const summary = await executeWorkload({
        plan: makePlan(),
        requestTimeoutMs: 50,

        executeRequest: async (request, { signal }) => {
            await sleep(500, undefined, { signal });

            return {
                statusCode: 200
            };
        }
    });

    assert.equal(summary.outcomeCounts.timeout, 5);
    assert.equal(summary.outcomeCounts.response, 0);
});

test('invalid handler responses are recorded as errors', async () => {
    const summary = await executeWorkload({
        plan: makePlan(),

        executeRequest: async () => ({
            statusCode: 999
        })
    });

    assert.equal(summary.outcomeCounts.error, 5);
});

test('pre-cancelled workloads dispatch no requests', async () => {
    const controller = new AbortController();

    controller.abort();

    let calls = 0;

    const summary = await executeWorkload({
        plan: makePlan(),
        signal: controller.signal,

        executeRequest: async () => {
            calls++;
            return { statusCode: 200 };
        }
    });

    assert.equal(calls, 0);
    assert.equal(summary.outcomeCounts.skipped, 5);
    assert.equal(summary.skipReasons.cancelled, 5);
    assert.equal(summary.interrupted, true);
});

test('cancellation stops active and future requests', async () => {
    const controller = new AbortController();

    const timer = setTimeout(
        () => controller.abort(),
        100
    );

    try {
        const summary = await executeWorkload({
            plan: makePlan(),
            signal: controller.signal,

            executeRequest: async (request, { signal }) => {
                await sleep(1000, undefined, { signal });

                return {
                    statusCode: 200
                };
            }
        });

        assert.equal(summary.interrupted, true);
        assert.ok(summary.outcomeCounts.cancelled > 0);
        assert.ok(summary.outcomeCounts.skipped > 0);
        assert.equal(summary.recordedRequests, 5);

    } finally {
        clearTimeout(timer);
    }
});

test('result callback receives every recorded result', async () => {
    const evidence = [];

    const summary = await executeWorkload({
        plan: makePlan(),
        executeRequest: success,

        onResult: result => {
            evidence.push(result);
        }
    });

    assert.equal(evidence.length, 5);

    assert.equal(
        evidence.length,
        summary.recordedRequests
    );
});

test('evidence recording failures invalidate the run', async () => {
    await assert.rejects(
        executeWorkload({
            plan: makePlan(),
            executeRequest: success,

            onResult: () => {
                throw new Error('Disk write failed');
            }
        }),
        /evidence recording failed/
    );
});

test('outcome accounting matches the planned workload', async () => {
    const summary = await executeWorkload({
        plan: makePlan(),

        executeRequest: async request => ({
            statusCode:
                request.requestId % 2 === 0
                    ? 500
                    : 200
        })
    });

    const total = Object.values(
        summary.outcomeCounts
    ).reduce(
        (sum, count) => sum + count,
        0
    );

    assert.equal(total, summary.plannedRequests);
    assert.equal(total, summary.recordedRequests);
    assert.equal(summary.statusCounts['200'], 3);
    assert.equal(summary.statusCounts['500'], 2);
});

test('completed workloads preserve the planned duration', async () => {
    const summary = await executeWorkload({
        plan: makePlan(),
        executeRequest: success
    });

    assert.ok(summary.elapsedMs >= 990);
});

test('request handlers can inspect earlier results', async () => {
    const observed = [];

    await executeWorkload({
        plan: makePlan(),

        executeRequest: async (request, { results }) => {
            observed.push({
                requestId: request.requestId,
                previousResults: results.size
            });

            return {
                statusCode: 200
            };
        }
    });

    assert.equal(observed[0].previousResults, 0);

    assert.ok(
        observed[observed.length - 1]
            .previousResults > 0
    );
});