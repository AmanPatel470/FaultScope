'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  SERVICES,
  QUERIES,
  normalizeQuery,
  validateRange,
  createTelemetryCollector,
} = require('../lib/telemetry-collector');

const RANGE = {
  start: '2026-12-09T16:00:00.000Z',
  end: '2026-12-09T16:03:00.000Z',
  stepSeconds: 5,
};

function mockResponse(result = []) {
  return new Response(
    JSON.stringify({
      status: 'success',
      data: {
        resultType: 'matrix',
        result,
      },
    }),
    {
      status: 200,
      headers: {
        'content-type': 'application/json',
      },
    }
  );
}

function sampleSeries() {
  return [
    {
      metric: {
        job: 'payment-service',
      },
      values: [
        [1796832000, '1.5'],
        [1796832005, '2.0'],
      ],
    },
  ];
}

test('includes all six microservices', () => {
  assert.equal(SERVICES.length, 6);

  assert.ok(
    SERVICES.includes('payment-service')
  );
});

test('defines eight telemetry queries', () => {
  assert.equal(
    Object.keys(QUERIES).length,
    8
  );
});

test('normalizes multiline Prometheus queries', () => {
  assert.equal(
    normalizeQuery(' sum  by (job) \n (up) '),
    'sum by (job) (up)'
  );
});

test('validates a valid telemetry range', () => {
  const range = validateRange(RANGE);

  assert.equal(range.stepSeconds, 5);

  assert.equal(
    range.endSeconds - range.startSeconds,
    180
  );
});

test('rejects invalid timestamps', () => {
  assert.throws(
    () => validateRange({
      ...RANGE,
      start: 'invalid',
    }),
    /Invalid telemetry timestamps/
  );
});

test('rejects reversed time ranges', () => {
  assert.throws(
    () => validateRange({
      ...RANGE,
      start: RANGE.end,
      end: RANGE.start,
    }),
    /Invalid telemetry time range/
  );
});

test('rejects excessively frequent query steps', () => {
  assert.throws(
    () => validateRange({
      ...RANGE,
      stepSeconds: 1,
    }),
    /Invalid telemetry query step/
  );
});

test('rejects excessive query steps', () => {
  assert.throws(
    () => validateRange({
      ...RANGE,
      stepSeconds: 61,
    }),
    /Invalid telemetry query step/
  );
});

test('rejects ranges exceeding four hours', () => {
  assert.throws(
    () => validateRange({
      ...RANGE,
      end: '2026-12-09T21:00:00.000Z',
    }),
    /exceeds four hours/
  );
});

test('uses the local Prometheus range endpoint', async () => {
  let capturedUrl;
  let capturedOptions;

  const collector = createTelemetryCollector({
    fetchImpl: async (url, options) => {
      capturedUrl = new URL(url);
      capturedOptions = options;

      return mockResponse(sampleSeries());
    },
  });

  await collector.queryRange(
    'up',
    RANGE
  );

  assert.equal(
    capturedUrl.origin,
    'http://127.0.0.1:9090'
  );

  assert.equal(
    capturedUrl.pathname,
    '/api/v1/query_range'
  );

  assert.equal(
    capturedUrl.searchParams.get('query'),
    'up'
  );

  assert.equal(
    capturedUrl.searchParams.get('step'),
    '5'
  );

  assert.equal(
    capturedOptions.redirect,
    'error'
  );

  assert.ok(capturedOptions.signal);
});

test('preserves Prometheus time-series values', async () => {
  const collector = createTelemetryCollector({
    fetchImpl: async () =>
      mockResponse(sampleSeries()),
  });

  const result = await collector.queryRange(
    'up',
    RANGE
  );

  assert.deepEqual(
    result.result,
    sampleSeries()
  );
});

test('rejects empty queries', async () => {
  const collector = createTelemetryCollector({
    fetchImpl: async () => mockResponse(),
  });

  await assert.rejects(
    collector.queryRange('', RANGE),
    /query is required/
  );
});

test('rejects unsuccessful HTTP responses', async () => {
  const collector = createTelemetryCollector({
    fetchImpl: async () =>
      new Response('{}', {
        status: 503,
      }),
  });

  await assert.rejects(
    collector.queryRange('up', RANGE),
    /HTTP 503/
  );
});

test('rejects malformed Prometheus responses', async () => {
  const collector = createTelemetryCollector({
    fetchImpl: async () =>
      new Response(
        JSON.stringify({
          status: 'success',
          data: {},
        })
      ),
  });

  await assert.rejects(
    collector.queryRange('up', RANGE),
    /Invalid Prometheus range response/
  );
});

test('collects all configured metrics', async () => {
  const collector = createTelemetryCollector({
    fetchImpl: async () =>
      mockResponse(sampleSeries()),
  });

  const result = await collector.collect(RANGE);

  assert.equal(result.totalQueries, 8);
  assert.equal(result.successfulQueries, 8);
  assert.equal(result.failedQueries, 0);
  assert.equal(result.allQueriesSucceeded, true);
});

test('records partial collection failures', async () => {
  let calls = 0;

  const collector = createTelemetryCollector({
    fetchImpl: async () => {
      calls++;

      if (calls === 2) {
        throw new Error(
          'Prometheus unavailable'
        );
      }

      return mockResponse(sampleSeries());
    },
  });

  const result = await collector.collect(RANGE);

  assert.equal(result.successfulQueries, 7);
  assert.equal(result.failedQueries, 1);
  assert.equal(result.allQueriesSucceeded, false);

  assert.equal(
    result.errors.errorRequestRate,
    'Prometheus unavailable'
  );
});

test('identifies empty metric series', async () => {
  const collector = createTelemetryCollector({
    fetchImpl: async () => mockResponse([]),
  });

  const result = await collector.collect(RANGE);

  assert.equal(result.emptyMetrics.length, 8);
  assert.equal(result.successfulQueries, 8);
});

test('preserves non-finite Prometheus samples', async () => {
  const series = [
    {
      metric: {
        job: 'payment-service',
      },
      values: [
        [1796832000, 'NaN'],
        [1796832005, '+Inf'],
      ],
    },
  ];

  const collector = createTelemetryCollector({
    fetchImpl: async () =>
      mockResponse(series),
  });

  const result = await collector.queryRange(
    'up',
    RANGE
  );

  assert.deepEqual(result.result, series);
});

test('supports cancellation before collection', async () => {
  const controller = new AbortController();

  controller.abort();

  let calls = 0;

  const collector = createTelemetryCollector({
    fetchImpl: async () => {
      calls++;

      return mockResponse();
    },
  });

  await assert.rejects(
    collector.collect({
      ...RANGE,
      signal: controller.signal,
    }),
    {
      name: 'AbortError',
    }
  );

  assert.equal(calls, 0);
});

test('preserves Prometheus warnings', async () => {
  const collector = createTelemetryCollector({
    fetchImpl: async () =>
      new Response(
        JSON.stringify({
          status: 'success',
          warnings: ['Example warning'],
          data: {
            resultType: 'matrix',
            result: sampleSeries(),
          },
        })
      ),
  });

  const result = await collector.queryRange(
    'up',
    RANGE
  );

  assert.deepEqual(
    result.warnings,
    ['Example warning']
  );
});