'use strict';

function readInt(name, fallback) {
  const raw = process.env[name];

  if (raw === undefined || raw === '') return fallback;

  const value = Number.parseInt(raw, 10);

  if (Number.isNaN(value) || value <= 0) {
    throw new Error(
      `Environment variable ${name} must be a positive integer, got "${raw}"`
    );
  }

  return value;
}

const nodeEnv = process.env.NODE_ENV || 'development';
const chaosRequested = process.env.CHAOS_ENABLED === 'true';

if (chaosRequested && nodeEnv !== 'development') {
  throw new Error(
    'Chaos injection is only permitted in development'
  );
}

const config = {
  serviceName: 'payment-service',
  nodeEnv,
  port: readInt('PORT', 3003),
  declineAboveCents: readInt('DECLINE_ABOVE_CENTS', 500000),

  chaosEnabled: chaosRequested && nodeEnv === 'development',
  chaosToken: process.env.CHAOS_CONTROL_TOKEN || '',
};

module.exports = config;
