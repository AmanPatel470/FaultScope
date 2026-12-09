'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

const {
    LIMITS,
    PRODUCTS,
    createSeededRandom,
    createWorkloadPlan
} = require('../lib/seeded-workload');

test('same seed produces identical random sequences', () => {
    const first = createSeededRandom(42);
    const second = createSeededRandom(42);

    for (let index = 0; index < 1000; index++) {
        assert.equal(first(), second());
    }
});

test('different seeds produce different sequences', () => {
    const first = createSeededRandom(42);
    const second = createSeededRandom(43);

    const firstValues = Array.from(
        { length: 100 },
        () => first()
    );

    const secondValues = Array.from(
        { length: 100 },
        () => second()
    );

    assert.notDeepEqual(firstValues, secondValues);
});

test('random values remain within the valid range', () => {
    const random = createSeededRandom(42);

    for (let index = 0; index < 10000; index++) {
        const value = random();

        assert.ok(value >= 0);
        assert.ok(value < 1);
    }
});

test('zero is a valid seed', () => {
    const random = createSeededRandom(0);

    assert.ok(Number.isFinite(random()));
});

test('maximum unsigned 32-bit seed is valid', () => {
    const random = createSeededRandom(0xffffffff);

    assert.ok(Number.isFinite(random()));
});

test('invalid seeds are rejected', () => {
    for (const seed of [
        -1,
        1.5,
        NaN,
        Infinity,
        0x100000000,
        '42'
    ]) {
        assert.throws(
            () => createSeededRandom(seed),
            RangeError
        );
    }
});

test('identical configurations produce identical plans', () => {
    const config = {
        seed: 42,
        rps: 2,
        durationSeconds: 60
    };

    const first = createWorkloadPlan(config);
    const second = createWorkloadPlan(config);

    assert.deepEqual(first, second);
    assert.equal(first.planHash, second.planHash);
});

test('different seeds produce different workload hashes', () => {
    const first = createWorkloadPlan({ seed: 42 });
    const second = createWorkloadPlan({ seed: 43 });

    assert.notEqual(first.planHash, second.planHash);
});

test('request count matches configured rate and duration', () => {
    const plan = createWorkloadPlan({
        seed: 42,
        rps: 5,
        durationSeconds: 60
    });

    assert.equal(plan.totalRequests, 300);
    assert.equal(plan.requests.length, 300);
});

test('fractional request rates are supported', () => {
    const plan = createWorkloadPlan({
        seed: 42,
        rps: 0.5,
        durationSeconds: 60
    });

    assert.equal(plan.totalRequests, 30);
    assert.equal(
        plan.requests[1].scheduledOffsetMs,
        2000
    );
});

test('requests have sequential unique identifiers', () => {
    const plan = createWorkloadPlan();

    plan.requests.forEach((request, index) => {
        assert.equal(request.requestId, index + 1);
    });
});

test('requests are scheduled at the configured interval', () => {
    const plan = createWorkloadPlan({
        rps: 2,
        durationSeconds: 10
    });

    plan.requests.forEach((request, index) => {
        assert.equal(
            request.scheduledOffsetMs,
            index * 500
        );
    });
});

test('all scheduled requests fall within the duration', () => {
    const plan = createWorkloadPlan({
        rps: 3,
        durationSeconds: 60
    });

    for (const request of plan.requests) {
        assert.ok(request.scheduledOffsetMs >= 0);

        assert.ok(
            request.scheduledOffsetMs <
            plan.durationSeconds * 1000
        );
    }
});

test('order creation uses valid products and quantities', () => {
    const plan = createWorkloadPlan({
        seed: 42,
        rps: 5,
        durationSeconds: 60
    });

    const orders = plan.requests.filter(
        request => request.operation === 'create_order'
    );

    assert.ok(orders.length > 0);

    for (const order of orders) {
        assert.ok(PRODUCTS.includes(order.productId));

        assert.ok(Number.isInteger(order.quantity));
        assert.ok(order.quantity >= 1);
        assert.ok(order.quantity <= LIMITS.maxQuantity);

        assert.equal(order.method, 'POST');
        assert.equal(order.path, '/api/orders');
    }
});

test('order lookups reference earlier planned orders', () => {
    const plan = createWorkloadPlan({
        seed: 42,
        rps: 5,
        durationSeconds: 60
    });

    const requestsById = new Map(
        plan.requests.map(request => [
            request.requestId,
            request
        ])
    );

    const lookups = plan.requests.filter(
        request => request.operation === 'get_order'
    );

    assert.ok(lookups.length > 0);

    for (const lookup of lookups) {
        const original = requestsById.get(
            lookup.referenceRequestId
        );

        assert.ok(original);

        assert.equal(
            original.operation,
            'create_order'
        );

        assert.ok(
            original.requestId < lookup.requestId
        );
    }
});

test('operation counts match generated requests', () => {
    const plan = createWorkloadPlan();

    const total = Object.values(
        plan.operationCounts
    ).reduce((sum, count) => sum + count, 0);

    assert.equal(total, plan.totalRequests);

    for (const [operation, count] of Object.entries(
        plan.operationCounts
    )) {
        assert.equal(
            plan.requests.filter(
                request => request.operation === operation
            ).length,
            count
        );
    }
});

test('inventory demand matches planned order quantities', () => {
    const plan = createWorkloadPlan();

    for (const product of PRODUCTS) {
        const expected = plan.requests
            .filter(request =>
                request.operation === 'create_order' &&
                request.productId === product
            )
            .reduce(
                (sum, request) => sum + request.quantity,
                0
            );

        assert.equal(
            plan.inventoryDemand[product],
            expected
        );
    }
});

test('invalid request rates are rejected', () => {
    for (const rps of [
        0,
        -1,
        NaN,
        Infinity,
        LIMITS.maxRps + 1
    ]) {
        assert.throws(
            () => createWorkloadPlan({ rps }),
            RangeError
        );
    }
});

test('invalid durations are rejected', () => {
    for (const durationSeconds of [
        0,
        -1,
        1.5,
        Infinity,
        LIMITS.maxDurationSeconds + 1
    ]) {
        assert.throws(
            () => createWorkloadPlan({ durationSeconds }),
            RangeError
        );
    }
});

test('oversized workloads are rejected', () => {
    assert.throws(
        () => createWorkloadPlan({
            rps: LIMITS.maxRps,
            durationSeconds: LIMITS.maxDurationSeconds
        }),
        RangeError
    );
});

test('empty workload schedules are rejected', () => {
    assert.throws(
        () => createWorkloadPlan({
            rps: 0.01,
            durationSeconds: 1
        }),
        RangeError
    );
});

test('workload hash is a valid SHA-256 digest', () => {
    const plan = createWorkloadPlan();

    assert.match(plan.planHash, /^[a-f0-9]{64}$/);
});

test('changing workload configuration changes the hash', () => {
    const first = createWorkloadPlan({
        seed: 42,
        rps: 2,
        durationSeconds: 60
    });

    const second = createWorkloadPlan({
        seed: 42,
        rps: 4,
        durationSeconds: 60
    });

    assert.notEqual(first.planHash, second.planHash);
});