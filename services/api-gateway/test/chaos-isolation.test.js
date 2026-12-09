'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { createApp } = require('../src/app');

const endpoints = [
  ['GET', '/internal/chaos/status'],
  ['POST', '/internal/chaos/activate'],
  ['DELETE', '/internal/chaos/clear'],
  ['GET', '/api/internal/chaos/status'],
  ['POST', '/api/internal/chaos/activate'],
  ['DELETE', '/api/internal/chaos/clear'],
];

for (const [method, path] of endpoints) {
  test(`gateway blocks ${method} ${path}`, async t => {
    const app = createApp();
    const server = app.listen(0, '127.0.0.1');

    await once(server, 'listening');

    t.after(async () => {
      await new Promise(resolve => {
        server.close(resolve);
        server.closeAllConnections();
      });
    });

    const base =
      `http://127.0.0.1:${server.address().port}`;

    const response = await fetch(`${base}${path}`, {
      method,
      headers: {
        'x-chaos-token':
          'test-only-token-12345678901234567890',
      },
      signal: AbortSignal.timeout(5000),
    });

    assert.equal(response.status, 404);

    const body = await response.json();

    assert.equal(body.error.code, 'NOT_FOUND');
  });
}
