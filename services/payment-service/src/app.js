'use strict';

const express = require('express');
const defaultConfig = require('./config');
const requestLogger = require('./middleware/requestLogger');
const metricsMiddleware = require('./middleware/metrics');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const healthRoutes = require('./routes/health');
const { createPaymentStore } = require('./paymentStore');
const { createPaymentsRouter } = require('./routes/payments');

const {
  createFaultController,
} = require('../../../chaos-simulator/lib/fault-controller');

const {
  createFaultMiddleware,
} = require('../../../chaos-simulator/lib/fault-middleware');

const {
  createFaultControlHandlers,
} = require('../../../chaos-simulator/lib/fault-control-handler');

function createApp({
  config = defaultConfig,
  store = createPaymentStore(),
} = {}) {
  const app = express();

  const controller = createFaultController({
    enabled:
      config.chaosEnabled === true &&
      config.nodeEnv === 'development',
  });

  const faultMiddleware = createFaultMiddleware({
    controller,
  });

  const chaos = createFaultControlHandlers({
    controller,
    token: config.chaosToken,
  });

  app.disable('x-powered-by');

  app.use(requestLogger);

  // Internal chaos control routes.
  // Authenticate before parsing the request body.
  app.get(
    '/internal/chaos/status',
    chaos.authorize,
    chaos.status
  );

  app.post(
    '/internal/chaos/activate',
    chaos.authorize,
    express.json({ limit: '2kb' }),
    chaos.activate
  );

  app.delete(
    '/internal/chaos/clear',
    chaos.authorize,
    chaos.clear
  );

  // Management traffic must not contaminate
  // application telemetry used for evaluation.
  app.use(metricsMiddleware);

  app.use(express.json({ limit: '10kb' }));

  app.use(healthRoutes);

  app.use(
    '/payments',
    createPaymentsRouter({
      store,
      config,
      faultMiddleware,
    })
  );

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
