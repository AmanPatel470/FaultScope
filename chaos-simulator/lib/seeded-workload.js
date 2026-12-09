'use strict';

const { createHash } = require('node:crypto');

const WORKLOAD_VERSION = 1;

const LIMITS = Object.freeze({
    maxRps: 50,
    maxDurationSeconds: 14400,
    maxRequests: 100000,
    maxQuantity: 2
});

const PRODUCTS = Object.freeze([
    'p-100',
    'p-200'
]);

/**
 * Deterministic pseudo-random number generator.
 * Uses the Mulberry32 algorithm.
 */
function createSeededRandom(seed) {
    if (
        !Number.isInteger(seed) ||
        seed < 0 ||
        seed > 0xffffffff
    ) {
        throw new RangeError(
            'Seed must be an unsigned 32-bit integer'
        );
    }

    let state = seed >>> 0;

    return function random() {
        state = (state + 0x6D2B79F5) >>> 0;

        let value = state;

        value = Math.imul(
            value ^ (value >>> 15),
            value | 1
        );

        value ^= value + Math.imul(
            value ^ (value >>> 7),
            value | 61
        );

        return (
            (value ^ (value >>> 14)) >>> 0
        ) / 4294967296;
    };
}

/**
 * Validate workload configuration before
 * allocating the request schedule.
 */
function validateConfig({
    seed,
    rps,
    durationSeconds
}) {
    if (
        !Number.isInteger(seed) ||
        seed < 0 ||
        seed > 0xffffffff
    ) {
        throw new RangeError('Invalid workload seed');
    }

    if (
        !Number.isFinite(rps) ||
        rps <= 0 ||
        rps > LIMITS.maxRps
    ) {
        throw new RangeError('Invalid request rate');
    }

    if (
        !Number.isInteger(durationSeconds) ||
        durationSeconds <= 0 ||
        durationSeconds > LIMITS.maxDurationSeconds
    ) {
        throw new RangeError('Invalid workload duration');
    }

    const totalRequests = Math.floor(
        rps * durationSeconds
    );

    if (
        totalRequests < 1 ||
        totalRequests > LIMITS.maxRequests
    ) {
        throw new RangeError(
            'Workload request count exceeds allowed limits'
        );
    }

    return totalRequests;
}

/**
 * Build a deterministic workload schedule.
 *
 * Traffic distribution:
 * 80% order creation
 * 10% order lookup
 * 10% service health checks
 *
 * Order lookups reference earlier planned order
 * creations rather than actual successful responses.
 */
function createWorkloadPlan({
    seed = 42,
    rps = 2,
    durationSeconds = 60
} = {}) {
    const totalRequests = validateConfig({
        seed,
        rps,
        durationSeconds
    });

    const random = createSeededRandom(seed);

    const requests = [];
    const plannedOrders = [];

    const inventoryDemand = Object.fromEntries(
        PRODUCTS.map(product => [product, 0])
    );

    for (
        let index = 0;
        index < totalRequests;
        index++
    ) {
        const requestId = index + 1;

        const scheduledOffsetMs = Math.floor(
            (index * 1000) / rps
        );

        const selection = random();

        const baseRequest = {
            requestId,
            scheduledOffsetMs
        };

        if (selection < 0.8) {
            const productIndex = Math.floor(
                random() * PRODUCTS.length
            );

            const productId = PRODUCTS[productIndex];

            const quantity = 1 + Math.floor(
                random() * LIMITS.maxQuantity
            );

            requests.push({
                ...baseRequest,
                operation: 'create_order',
                method: 'POST',
                path: '/api/orders',
                productId,
                quantity
            });

            plannedOrders.push(requestId);

            inventoryDemand[productId] += quantity;

        } else if (
            selection < 0.9 &&
            plannedOrders.length > 0
        ) {
            const orderIndex = Math.floor(
                random() * plannedOrders.length
            );

            requests.push({
                ...baseRequest,
                operation: 'get_order',
                method: 'GET',
                path: '/api/orders/:id',
                referenceRequestId:
                    plannedOrders[orderIndex]
            });

        } else {
            requests.push({
                ...baseRequest,
                operation: 'health_check',
                method: 'GET',
                path: '/health/services'
            });
        }
    }

    const operationCounts = {
        create_order: 0,
        get_order: 0,
        health_check: 0
    };

    for (const request of requests) {
        operationCounts[request.operation]++;
    }

    const plan = {
        version: WORKLOAD_VERSION,
        seed,
        rps,
        durationSeconds,
        totalRequests,
        operationCounts,
        inventoryDemand,
        requests
    };

    const planHash = createHash('sha256')
        .update(JSON.stringify(plan))
        .digest('hex');

    return {
        ...plan,
        planHash
    };
}

module.exports = {
    WORKLOAD_VERSION,
    LIMITS,
    PRODUCTS,
    createSeededRandom,
    createWorkloadPlan
};