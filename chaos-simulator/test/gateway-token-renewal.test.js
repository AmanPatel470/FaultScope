'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const { createGatewayClient } = require(
    path.resolve(
        'chaos-simulator/lib/gateway-client.js'
    )
);

function makeToken(seconds) {
    const payload = Buffer.from(JSON.stringify({
        exp: Math.floor(Date.now() / 1000) + seconds
    })).toString('base64url');

    return `header.${payload}.signature`;
}

function jsonResponse(data, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            'content-type': 'application/json'
        }
    });
}

const order = {
    operation: 'create_order',
    productId: 'p-100',
    quantity: 1
};

function setup({
    firstLifetime = 10,
    failRefresh = false
} = {}) {
    let loginCount = 0;
    let orderCount = 0;
    let latestToken;

    const client = createGatewayClient({
        fetchImpl: async (url, options) => {
            if (url.endsWith('/api/auth/login')) {
                loginCount++;

                if (loginCount > 1 && failRefresh) {
                    return jsonResponse({}, 503);
                }

                latestToken = makeToken(
                    loginCount === 1
                        ? firstLifetime
                        : 3600
                );

                return jsonResponse({
                    token: latestToken
                });
            }

            if (url.endsWith('/health/services')) {
                return jsonResponse({ status: 'ok' });
            }

            orderCount++;

            assert.equal(
                options.headers.authorization,
                `Bearer ${latestToken}`
            );

            return jsonResponse({
                orderId: 'order-1'
            }, 201);
        }
    });

    return {
        client,
        loginCount: () => loginCount,
        orderCount: () => orderCount
    };
}

test('renews a token approaching expiration', async () => {
    const s = setup();

    await s.client.login();

    const result = await s.client.executeRequest(order);

    assert.equal(result.statusCode, 201);
    assert.equal(s.loginCount(), 2);
    assert.equal(s.orderCount(), 1);
});

test('does not renew a valid long-lived token', async () => {
    const s = setup({ firstLifetime: 3600 });

    await s.client.login();
    await s.client.executeRequest(order);

    assert.equal(s.loginCount(), 1);
});

test('concurrent requests share one renewal', async () => {
    const s = setup();

    await s.client.login();

    await Promise.all(
        Array.from({ length: 20 }, () =>
            s.client.executeRequest(order)
        )
    );

    assert.equal(s.loginCount(), 2);
    assert.equal(s.orderCount(), 20);
});

test('health checks do not trigger token renewal', async () => {
    const s = setup();

    await s.client.login();

    await s.client.executeRequest({
        operation: 'health_check'
    });

    assert.equal(s.loginCount(), 1);
});

test('failed renewal prevents order submission', async () => {
    const s = setup({ failRefresh: true });

    await s.client.login();

    await assert.rejects(
        s.client.executeRequest(order),
        /Gateway login failed/
    );

    assert.equal(s.orderCount(), 0);
});

test('cancelled requests do not trigger renewal', async () => {
    const s = setup();

    await s.client.login();

    const controller = new AbortController();
    controller.abort();

    await assert.rejects(
        s.client.executeRequest(order, {
            signal: controller.signal
        })
    );

    assert.equal(s.loginCount(), 1);
    assert.equal(s.orderCount(), 0);
});

test('renewed tokens are reused by later requests', async () => {
    const s = setup();

    await s.client.login();

    await s.client.executeRequest(order);
    await s.client.executeRequest(order);
    await s.client.executeRequest(order);

    assert.equal(s.loginCount(), 2);
    assert.equal(s.orderCount(), 3);
});

test('rejects already expired login tokens', async () => {
    const s = setup({ firstLifetime: -60 });

    await assert.rejects(
        s.client.login(),
        /expired token/
    );
});
