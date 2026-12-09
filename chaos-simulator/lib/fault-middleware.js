'use strict';

const { LIMITS } = require('./fault-controller');

function createFaultMiddleware({ controller }) {
  if (
    !controller ||
    typeof controller.getActiveFault !== 'function' ||
    typeof controller.getCancellationSignal !== 'function'
  ) {
    throw new TypeError('A fault controller is required');
  }

  let pendingRequests = 0;

  return function faultMiddleware(req, res, next) {
    const fault = controller.getActiveFault();

    function disconnected() {
      return (
        req.aborted ||
        res.destroyed ||
        res.writableEnded
      );
    }

    if (disconnected()) {
      return;
    }

    if (!fault) {
      return next();
    }

    if (fault.type === 'http_500') {
      return res.status(500).json({
        error: {
          code: 'CHAOS_INJECTED_FAILURE',
          message: 'Controlled HTTP 500 fault',
        },
      });
    }

    if (
      fault.type === 'latency' ||
      fault.type === 'timeout'
    ) {
      if (
        pendingRequests >= LIMITS.maxPendingRequests
      ) {
        return res.status(503).json({
          error: {
            code: 'CHAOS_CAPACITY_EXCEEDED',
            message: 'Artificial delay capacity exceeded',
          },
        });
      }

      const signal = controller.getCancellationSignal();

      if (!signal) {
        return next();
      }

      pendingRequests++;

      let settled = false;
      let timer;

      function cleanup() {
        clearTimeout(timer);

        res.removeListener('close', onClose);

        signal.removeEventListener(
          'abort',
          onCancel
        );

        pendingRequests--;
      }

      function settle() {
        if (settled) return false;

        settled = true;
        cleanup();

        return true;
      }

      function onClose() {
        settle();
      }

      function onCancel() {
        if (!settle()) return;

        if (disconnected()) return;

        return res.status(503).json({
          error: {
            code: 'CHAOS_FAULT_CANCELLED',
            message: 'Controlled fault was cancelled',
          },
        });
      }

      function resume() {
        // Check the deadline even if the event loop
        // has delayed the expiration timer.
        controller.getActiveFault();

        if (!settle()) return;

        if (disconnected()) return;

        next();
      }

      res.once('close', onClose);

      signal.addEventListener(
        'abort',
        onCancel,
        { once: true }
      );

      timer = setTimeout(resume, fault.delayMs);

      if (disconnected()) {
        onClose();
      } else if (signal.aborted) {
        onCancel();
      }

      return;
    }

    return next(
      new Error('Unexpected active chaos fault type')
    );
  };
}

module.exports = { createFaultMiddleware };
