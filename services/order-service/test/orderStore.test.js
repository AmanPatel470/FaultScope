'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createOrderStore } = require('../src/orderStore');

test('default capacity preserves the 1000-order limit', () => {
  const store = createOrderStore();

  for (let i = 0; i <= 1000; i++) {
    store.save({ orderId: String(i) });
  }

  assert.equal(store.get('0'), null);
  assert.ok(store.get('1000'));
});

test('custom capacity supports longer workloads', () => {
  const store = createOrderStore({ maxOrders: 20000 });

  for (let i = 0; i < 10000; i++) {
    store.save({ orderId: String(i) });
  }

  assert.ok(store.get('0'));
  assert.ok(store.get('9999'));
});

test('oldest order is evicted at configured capacity', () => {
  const store = createOrderStore({ maxOrders: 2 });

  store.save({ orderId: 'a' });
  store.save({ orderId: 'b' });
  store.save({ orderId: 'c' });

  assert.equal(store.get('a'), null);
  assert.ok(store.get('b'));
  assert.ok(store.get('c'));
});

test('updating an existing order does not evict another order', () => {
  const store = createOrderStore({ maxOrders: 2 });

  store.save({ orderId: 'a', status: 'PENDING' });
  store.save({ orderId: 'b' });
  store.save({ orderId: 'a', status: 'CONFIRMED' });

  assert.equal(store.get('a').status, 'CONFIRMED');
  assert.ok(store.get('b'));
});

test('invalid capacities are rejected', () => {
  for (const value of [0, -1, 1.5, NaN, Infinity, 100001]) {
    assert.throws(
      () => createOrderStore({ maxOrders: value }),
      RangeError
    );
  }
});

test('missing order returns null', () => {
  const store = createOrderStore();
  assert.equal(store.get('missing'), null);
});
