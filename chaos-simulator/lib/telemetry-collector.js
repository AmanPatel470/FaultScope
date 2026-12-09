'use strict';

const SERVICES = Object.freeze([
  'api-gateway',
  'auth-service',
  'order-service',
  'payment-service',
  'inventory-service',
  'notification-service',
]);

const PROMETHEUS_URL = 'http://127.0.0.1:9090';

const QUERIES = Object.freeze({
  requestRate: `
    sum by (job) (
      rate(
        http_server_request_duration_seconds_count[30s]
      )
    )
  `,

  errorRequestRate: `
    sum by (job) (
      rate(
        http_server_request_duration_seconds_count{
          http_response_status_code=~"5.."
        }[30s]
      )
    )
  `,

  errorRatio: `
    (
      sum by (job) (
        rate(
          http_server_request_duration_seconds_count{
            http_response_status_code=~"5.."
          }[30s]
        )
      )
      or
      0 * sum by (job) (
        rate(
          http_server_request_duration_seconds_count[30s]
        )
      )
    )
    /
    sum by (job) (
      rate(
        http_server_request_duration_seconds_count[30s]
      )
    )
  `,

  averageLatency: `
    sum by (job) (
      rate(
        http_server_request_duration_seconds_sum[30s]
      )
    )
    /
    sum by (job) (
      rate(
        http_server_request_duration_seconds_count[30s]
      )
    )
  `,

  p95Latency: `
    histogram_quantile(
      0.95,
      sum by (job, le) (
        rate(
          http_server_request_duration_seconds_bucket[30s]
        )
      )
    )
  `,

  activeRequests: `
    sum by (job) (
      http_server_active_requests
    )
  `,

  responseStatusRate: `
    sum by (job, http_response_status_code) (
      rate(
        http_server_request_duration_seconds_count[30s]
      )
    )
  `,

  serviceUp: `
    up
  `,
});

function normalizeQuery(query) {
  return query.replace(/\s+/g, ' ').trim();
}

function validateRange({
  start,
  end,
  stepSeconds = 5,
}) {
  const startMs = Date.parse(start);
  const endMs = Date.parse(end);

  if (
    !Number.isFinite(startMs) ||
    !Number.isFinite(endMs)
  ) {
    throw new Error('Invalid telemetry timestamps');
  }

  if (endMs <= startMs) {
    throw new Error('Invalid telemetry time range');
  }

  if (
    !Number.isInteger(stepSeconds) ||
    stepSeconds < 5 ||
    stepSeconds > 60
  ) {
    throw new Error('Invalid telemetry query step');
  }

  if (endMs - startMs > 14400000) {
    throw new Error('Telemetry range exceeds four hours');
  }

  return {
    startSeconds: startMs / 1000,
    endSeconds: endMs / 1000,
    stepSeconds,
  };
}

function createTelemetryCollector({
  fetchImpl = globalThis.fetch,
} = {}) {
  if (typeof fetchImpl !== 'function') {
    throw new TypeError(
      'A fetch implementation is required'
    );
  }

  async function queryRange(
    query,
    {
      start,
      end,
      stepSeconds = 5,
      signal,
    }
  ) {
    const range = validateRange({
      start,
      end,
      stepSeconds,
    });

    if (
      typeof query !== 'string' ||
      !query.trim()
    ) {
      throw new Error('Prometheus query is required');
    }

    const url = new URL(
      '/api/v1/query_range',
      PROMETHEUS_URL
    );

    url.searchParams.set(
      'query',
      normalizeQuery(query)
    );

    url.searchParams.set(
      'start',
      String(range.startSeconds)
    );

    url.searchParams.set(
      'end',
      String(range.endSeconds)
    );

    url.searchParams.set(
      'step',
      String(range.stepSeconds)
    );

    const timeoutSignal =
      AbortSignal.timeout(10000);

    const requestSignal = signal
      ? AbortSignal.any([
          signal,
          timeoutSignal,
        ])
      : timeoutSignal;

    const response = await fetchImpl(
      url.toString(),
      {
        method: 'GET',
        redirect: 'error',
        signal: requestSignal,
      }
    );

    if (!response.ok) {
      throw new Error(
        `Prometheus request failed: HTTP ${response.status}`
      );
    }

    const payload = await response.json();

    if (
      payload.status !== 'success' ||
      payload.data?.resultType !== 'matrix' ||
      !Array.isArray(payload.data.result)
    ) {
      throw new Error(
        'Invalid Prometheus range response'
      );
    }

    return {
      resultType: payload.data.resultType,
      result: payload.data.result,
      warnings: payload.warnings ?? [],
    };
  }

  async function collect({
    start,
    end,
    stepSeconds = 5,
    signal,
  }) {
    validateRange({
      start,
      end,
      stepSeconds,
    });

    const collectedAt =
      new Date().toISOString();

    const metrics = {};
    const errors = {};

    for (const [name, query] of
      Object.entries(QUERIES)) {
      signal?.throwIfAborted();

      try {
        const data = await queryRange(
          query,
          {
            start,
            end,
            stepSeconds,
            signal,
          }
        );

        metrics[name] = {
          query: normalizeQuery(query),
          seriesCount: data.result.length,
          warnings: data.warnings,
          series: data.result,
        };
      } catch (error) {
        signal?.throwIfAborted();

        errors[name] = String(
          error?.message ?? error
        );
      }
    }

    const successfulQueries =
      Object.keys(metrics).length;

    const failedQueries =
      Object.keys(errors).length;

    const emptyMetrics = Object.entries(metrics)
      .filter(([, metric]) =>
        metric.seriesCount === 0
      )
      .map(([name]) => name);

    return {
      collectedAt,
      start,
      end,
      stepSeconds,
      expectedServices: [...SERVICES],
      totalQueries: Object.keys(QUERIES).length,
      successfulQueries,
      failedQueries,
      allQueriesSucceeded: failedQueries === 0,
      emptyMetrics,
      metrics,
      errors,
    };
  }

  return {
    queryRange,
    collect,
  };
}

module.exports = {
  SERVICES,
  QUERIES,
  normalizeQuery,
  validateRange,
  createTelemetryCollector,
};