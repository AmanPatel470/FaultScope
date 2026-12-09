'use strict';

const LOCAL_HOSTS = new Set([
    'localhost',
    '127.0.0.1',
    '[::1]'
]);

function validateGatewayUrl(value) {
    const url = new URL(value);

    if (!LOCAL_HOSTS.has(url.hostname)) {
        throw new Error(
            'Only local gateway connections are allowed'
        );
    }

    if (!['http:', 'https:'].includes(url.protocol)) {
        throw new Error('Invalid gateway protocol');
    }

    if (
        url.username ||
        url.password ||
        url.search ||
        url.hash ||
        url.pathname !== '/'
    ) {
        throw new Error('Invalid gateway base URL');
    }

    return url.origin;
}

async function readJson(response) {
    const text = await response.text();

    if (!text) {
        return null;
    }

    try {
        return JSON.parse(text);
    } catch {
        return null;
    }
}

function createGatewayClient({
    gateway = 'http://127.0.0.1:3000',
    fetchImpl = globalThis.fetch
} = {}) {
    const baseUrl = validateGatewayUrl(gateway);

    if (typeof fetchImpl !== 'function') {
        throw new TypeError('A fetch implementation is required');
    }

    let token = null;

    async function login({
        username = 'alice',
        password = 'alice-pass',
        signal = AbortSignal.timeout(5000)
    } = {}) {
        token = null;

        const response = await fetchImpl(
            `${baseUrl}/api/auth/login`,
            {
                method: 'POST',
                redirect: 'error',
                headers: {
                    'content-type': 'application/json'
                },
                body: JSON.stringify({
                    username,
                    password
                }),
                signal
            }
        );

        const data = await readJson(response);

        if (!response.ok) {
            throw new Error(
                `Gateway login failed: HTTP ${response.status}`
            );
        }

        if (
            typeof data?.token !== 'string' ||
            !data.token
        ) {
            throw new Error(
                'Login response did not contain a token'
            );
        }

        token = data.token;

        return {
            authenticated: true,
            statusCode: response.status
        };
    }

    async function executeRequest(
        request,
        { signal, results = new Map() } = {}
    ) {
        let path;
        let method;
        let body;

        const headers = {};

        switch (request.operation) {
            case 'create_order': {
                path = '/api/orders';
                method = 'POST';

                body = {
                    items: [
                        {
                            productId: request.productId,
                            quantity: request.quantity
                        }
                    ]
                };

                break;
            }

            case 'get_order': {
                const reference = results.get(
                    request.referenceRequestId
                );

                const orderId =
                    reference?.data?.orderId;

                if (
                    reference?.outcome !== 'response' ||
                    reference.statusCode !== 201 ||
                    typeof orderId !== 'string' ||
                    !orderId
                ) {
                    const error = new Error(
                        'Referenced order is unavailable'
                    );

                    error.code =
                        'ORDER_REFERENCE_UNAVAILABLE';

                    throw error;
                }

                path =
                    '/api/orders/' +
                    encodeURIComponent(orderId);

                method = 'GET';

                break;
            }

            case 'health_check': {
                path = '/health/services';
                method = 'GET';

                break;
            }

            default:
                throw new Error(
                    'Unsupported workload operation'
                );
        }

        if (request.operation !== 'health_check') {
            if (!token) {
                throw new Error(
                    'Gateway client is not authenticated'
                );
            }

            headers.authorization =
                `Bearer ${token}`;
        }

        if (body) {
            headers['content-type'] =
                'application/json';
        }

        const response = await fetchImpl(
            `${baseUrl}${path}`,
            {
                method,
                headers,
                redirect: 'error',
                body: body
                    ? JSON.stringify(body)
                    : undefined,
                signal
            }
        );

        const data = await readJson(response);

        // Store only fields needed for experiment evidence.
        // Do not persist authentication tokens or full responses.
        const evidence = {};

        if (typeof data?.orderId === 'string') {
            evidence.orderId = data.orderId;
        }

        if (typeof data?.error?.code === 'string') {
            evidence.errorCode = data.error.code;
        }

        if (typeof data?.status === 'string') {
            evidence.status = data.status;
        }

        evidence.requestId =
            response.headers.get('x-request-id');

        return {
            statusCode: response.status,
            data: evidence
        };
    }

    return {
        baseUrl,
        login,
        executeRequest
    };
}

module.exports = {
    validateGatewayUrl,
    createGatewayClient
};