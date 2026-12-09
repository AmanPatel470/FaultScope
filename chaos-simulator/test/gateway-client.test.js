'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

const {
    validateGatewayUrl,
    createGatewayClient
} = require('../lib/gateway-client');

const {
    createWorkloadPlan
} = require('../lib/seeded-workload');

const {
    executeWorkload
} = require('../lib/workload-executor');

function jsonResponse(status, data) {
    return new Response(
        JSON.stringify(data),
        {
            status,
            headers: {
                'content-type': 'application/json',
                'x-request-id': 'test-request-id'
            }
        }
    );
}

function mockGateway() {
    const calls = [];

    const client = createGatewayClient({
        fetchImpl: async (url, options) => {
            calls.push({ url, options });

            if (url.endsWith('/api/auth/login')) {
                return jsonResponse(200, {
                    token: 'test-token'
                });
            }

            if (
                url.endsWith('/api/orders') &&
                options.method === 'POST'
            ) {
                return jsonResponse(201, {
                    orderId: 'order-123',
                    status: 'CONFIRMED'
                });
            }

            if (url.includes('/api/orders/')) {
                return jsonResponse(200, {
                    orderId: 'order-123'
                });
            }

            return jsonResponse(200, {
                status: 'ok'
            });
        }
    });

    return { client, calls };
}

test('accepts loopback gateway addresses', () => {
    assert.equal(
        validateGatewayUrl(
            'http://127.0.0.1:3000'
        ),
        'http://127.0.0.1:3000'
    );

    assert.equal(
        validateGatewayUrl(
            'http://localhost:3000'
        ),
        'http://localhost:3000'
    );
});

test('rejects external gateway addresses', () => {
    assert.throws(
        () => validateGatewayUrl(
            'https://example.com'
        ),
        /Only local/
    );
});

test('rejects embedded credentials and URL paths', () => {
    for (const url of [
        'http://user:pass@localhost:3000',
        'http://localhost:3000/api',
        'http://localhost:3000?x=1',
        'http://localhost:3000#test'
    ]) {
        assert.throws(
            () => validateGatewayUrl(url),
            /Invalid gateway base URL/
        );
    }
});

test('rejects unsupported protocols', () => {
    assert.throws(
        () => validateGatewayUrl(
            'ftp://localhost'
        ),
        /Invalid gateway protocol/
    );
});

test('login sends the correct credentials', async () => {
    const { client, calls } = mockGateway();

    const result = await client.login();

    assert.equal(result.authenticated, true);

    assert.equal(
        calls[0].options.method,
        'POST'
    );

    assert.deepEqual(
        JSON.parse(calls[0].options.body),
        {
            username: 'alice',
            password: 'alice-pass'
        }
    );

    assert.equal(result.token, undefined);
});

test('login rejects invalid credentials', async () => {
    const client = createGatewayClient({
        fetchImpl: async () =>
            jsonResponse(401, {})
    });

    await assert.rejects(
        client.login(),
        /HTTP 401/
    );
});

test('login rejects missing authentication tokens', async () => {
    const client = createGatewayClient({
        fetchImpl: async () =>
            jsonResponse(200, {})
    });

    await assert.rejects(
        client.login(),
        /did not contain a token/
    );
});

test('protected requests require authentication', async () => {
    const { client } = mockGateway();

    await assert.rejects(
        client.executeRequest({
            operation: 'create_order',
            productId: 'p-100',
            quantity: 1
        }),
        /not authenticated/
    );
});

test('order creation uses the correct API payload', async () => {
    const { client, calls } = mockGateway();

    await client.login();

    const result = await client.executeRequest({
        operation: 'create_order',
        productId: 'p-100',
        quantity: 2
    });

    assert.equal(result.statusCode, 201);

    assert.equal(
        result.data.orderId,
        'order-123'
    );

    assert.deepEqual(
        JSON.parse(calls[1].options.body),
        {
            items: [
                {
                    productId: 'p-100',
                    quantity: 2
                }
            ]
        }
    );

    assert.equal(
        calls[1].options.headers.authorization,
        'Bearer test-token'
    );
});

test('order lookup resolves the planned reference', async () => {
    const { client, calls } = mockGateway();

    await client.login();

    const results = new Map([
        [
            1,
            {
                outcome: 'response',
                statusCode: 201,
                data: {
                    orderId: 'order-123'
                }
            }
        ]
    ]);

    const result = await client.executeRequest(
        {
            operation: 'get_order',
            referenceRequestId: 1
        },
        { results }
    );

    assert.equal(result.statusCode, 200);

    assert.ok(
        calls[1].url.endsWith(
            '/api/orders/order-123'
        )
    );
});

test('missing order references do not send HTTP requests', async () => {
    const { client, calls } = mockGateway();

    await client.login();

    await assert.rejects(
        client.executeRequest(
            {
                operation: 'get_order',
                referenceRequestId: 99
            },
            {
                results: new Map()
            }
        ),
        {
            code: 'ORDER_REFERENCE_UNAVAILABLE'
        }
    );

    assert.equal(calls.length, 1);
});

test('failed orders cannot be used as lookup references', async () => {
    const { client } = mockGateway();

    await client.login();

    const results = new Map([
        [
            1,
            {
                outcome: 'response',
                statusCode: 500
            }
        ]
    ]);

    await assert.rejects(
        client.executeRequest(
            {
                operation: 'get_order',
                referenceRequestId: 1
            },
            { results }
        ),
        {
            code: 'ORDER_REFERENCE_UNAVAILABLE'
        }
    );
});

test('health checks do not require authentication', async () => {
    const { client, calls } = mockGateway();

    const result = await client.executeRequest({
        operation: 'health_check'
    });

    assert.equal(result.statusCode, 200);

    assert.equal(
        calls[0].options.headers.authorization,
        undefined
    );
});

test('HTTP redirects are prohibited', async () => {
    const { client, calls } = mockGateway();

    await client.login();

    await client.executeRequest({
        operation: 'health_check'
    });

    for (const call of calls) {
        assert.equal(
            call.options.redirect,
            'error'
        );
    }
});

test('request cancellation signal is forwarded', async () => {
    const { client, calls } = mockGateway();

    const controller = new AbortController();

    await client.executeRequest(
        {
            operation: 'health_check'
        },
        {
            signal: controller.signal
        }
    );

    assert.equal(
        calls[0].options.signal,
        controller.signal
    );
});

test('unsupported operations are rejected', async () => {
    const { client } = mockGateway();

    await assert.rejects(
        client.executeRequest({
            operation: 'unknown'
        }),
        /Unsupported workload operation/
    );
});

test('executor records missing references as skipped', async () => {
    const plan = createWorkloadPlan({
        seed: 42,
        rps: 2,
        durationSeconds: 1
    });

    const result = await executeWorkload({
        plan,

        executeRequest: async () => {
            const error = new Error(
                'Referenced order is unavailable'
            );

            error.code =
                'ORDER_REFERENCE_UNAVAILABLE';

            throw error;
        }
    });

    assert.equal(
        result.outcomeCounts.skipped,
        2
    );

    assert.equal(
        result.skipReasons.order_reference_unavailable,
        2
    );

    assert.equal(
        result.outcomeCounts.error,
        0
    );
});

test('HTTP failures preserve error codes without tokens', async () => {
    const client = createGatewayClient({
        fetchImpl: async () =>
            jsonResponse(500, {
                error: {
                    code: 'UPSTREAM_FAILURE'
                },
                token: 'must-not-be-recorded'
            })
    });

    const result = await client.executeRequest({
        operation: 'health_check'
    });

    assert.equal(result.statusCode, 500);

    assert.equal(
        result.data.errorCode,
        'UPSTREAM_FAILURE'
    );

    assert.equal(
        result.data.token,
        undefined
    );
});