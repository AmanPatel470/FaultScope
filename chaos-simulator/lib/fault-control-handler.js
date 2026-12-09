'use strict';

const {
  timingSafeEqual,
  createHash,
} = require('node:crypto');

const LOOPBACK_ADDRESSES = new Set([
  '127.0.0.1',
  '::1',
  '::ffff:127.0.0.1',
]);

function secureCompare(actual, expected) {
  if (typeof actual !== 'string') {
    return false;
  }

  const hash = value =>
    createHash('sha256').update(value).digest();

  return timingSafeEqual(
    hash(actual),
    hash(expected)
  );
}

function createFaultControlHandlers({
  controller,
  token,
}) {
  if (
    !controller ||
    typeof controller.status !== 'function'
  ) {
    throw new TypeError('A fault controller is required');
  }

  if (
    controller.status().enabled &&
    (typeof token !== 'string' || token.length < 32)
  ) {
    throw new Error(
      'Chaos control token must contain at least 32 characters'
    );
  }

  function authorize(req, res, next) {
    if (!controller.status().enabled) {
      return res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Not found',
        },
      });
    }

    const address = req.socket?.remoteAddress;

    if (!LOOPBACK_ADDRESSES.has(address)) {
      return res.status(403).json({
        error: {
          code: 'CHAOS_LOCAL_ONLY',
          message: 'Local connections only',
        },
      });
    }

    if (
      !secureCompare(
        req.headers['x-chaos-token'],
        token
      )
    ) {
      return res.status(401).json({
        error: {
          code: 'CHAOS_UNAUTHORIZED',
          message: 'Invalid chaos control credentials',
        },
      });
    }

    next();
  }

  function status(req, res) {
    return res.json(controller.status());
  }

  function activate(req, res) {
    const body = req.body;

    if (
      !body ||
      typeof body !== 'object' ||
      Array.isArray(body) ||
      Object.keys(body).some(
        key => ![
          'type',
          'durationMs',
          'delayMs',
        ].includes(key)
      )
    ) {
      return res.status(400).json({
        error: {
          code: 'INVALID_CHAOS_REQUEST',
          message: 'Invalid fault configuration',
        },
      });
    }

    if (controller.getActiveFault()) {
      return res.status(409).json({
        error: {
          code: 'CHAOS_FAULT_ACTIVE',
          message: 'A fault is already active',
        },
      });
    }

    try {
      const fault = controller.activate(body);

      return res.status(201).json({
        activeFault: fault,
      });
    } catch (error) {
      return res.status(400).json({
        error: {
          code: 'INVALID_CHAOS_FAULT',
          message: error.message,
        },
      });
    }
  }

  function clear(req, res) {
    controller.clear();

    return res.json(controller.status());
  }

  return {
    authorize,
    status,
    activate,
    clear,
  };
}

module.exports = {
  createFaultControlHandlers,
};
