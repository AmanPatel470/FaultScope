'use strict';

const DEFAULT_MAX_ORDERS = 1000;
const MAX_ALLOWED_ORDERS = 100000;

function createOrderStore({
  maxOrders = Number(process.env.MAX_ORDERS ?? DEFAULT_MAX_ORDERS),
} = {}) {
  if (
    !Number.isSafeInteger(maxOrders) ||
    maxOrders < 1 ||
    maxOrders > MAX_ALLOWED_ORDERS
  ) {
    throw new RangeError('MAX_ORDERS must be an integer between 1 and 100000');
  }

  const orders = new Map();

  return {
    save(order) {
      orders.set(order.orderId, order);

      if (orders.size > maxOrders) {
        orders.delete(orders.keys().next().value);
      }
    },

    get: (orderId) => orders.get(orderId) || null,
  };
}

module.exports = { createOrderStore };
