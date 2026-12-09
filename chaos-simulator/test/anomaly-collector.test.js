'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  SERVICES,
} = require('../lib/telemetry-collector');

const {
  VALID_STAGES,
  createAnomalyCollector,
} = require('../lib/anomaly-collector');

// Mock response for transport testing only.
// These values are not experimental results.
const MOCK_DATA = {
  score: 0.71,
  threshold: 0.64,
  is_anomaly: true,
};

function json(data = MOCK_DATA, status = 200) {
  return new Response(
    JSON.stringify(data),
    {
      status,
      headers: {
        'content-type': 'application/json',
      },
    }
  );
}

function setup() {
  const calls = [];

  const collector = createAnomalyCollector({
    fetchImpl: async (url, options) => {
      calls.push({ url, options });

      return json();
    },
  });

  return { collector, calls };
}

test('defines all experiment observation stages', () => {
  assert.deepEqual(VALID_STAGES, [
    'normal',
    'fault',
    'recovery',
    'transition',
  ]);
});

test('rejects invalid fetch implementations', () => {
  assert.throws(
    () => createAnomalyCollector({
      fetchImpl: null,
    }),
    /fetch implementation/
  );
});

test('rejects invalid request timeouts', () => {
  assert.throws(
    () => createAnomalyCollector({
      requestTimeoutMs: 20000,
    }),
    /Invalid anomaly request timeout/
  );
});

test('rejects unknown services', async () => {
  const { collector } = setup();

  await assert.rejects(
    collector.observeService({
      service: 'unknown-service',
      stage: 'normal',
    }),
    /Unknown service/
  );
});

test('rejects invalid observation stages', async () => {
  const { collector } = setup();

  await assert.rejects(
    collector.observeService({
      service: 'payment-service',
      stage: 'unknown',
    }),
    /Invalid observation stage/
  );
});

test('uses the local anomaly endpoint', async () => {
  const { collector, calls } = setup();

  await collector.observeService({
    service: 'payment-service',
    stage: 'normal',
  });

  assert.equal(
    calls[0].url,
    'http://127.0.0.1:4000/api/anomaly/services/payment-service'
  );

  assert.equal(
    calls[0].options.method,
    'GET'
  );

  assert.equal(
    calls[0].options.redirect,
    'error'
  );

  assert.ok(calls[0].options.signal);
});

test('preserves original anomaly responses', async () => {
  const { collector } = setup();

  const result = await collector.observeService({
    service: 'payment-service',
    stage: 'fault',
  });

  assert.equal(result.outcome, 'success');
  assert.equal(result.stage, 'fault');

  assert.deepEqual(
    result.data,
    MOCK_DATA
  );
});

test('records observation timestamps and latency', async () => {
  const { collector } = setup();

  const result = await collector.observeService({
    service: 'payment-service',
    stage: 'normal',
  });

  assert.ok(
    Number.isFinite(
      Date.parse(result.requestedAt)
    )
  );

  assert.ok(
    Number.isFinite(
      Date.parse(result.observedAt)
    )
  );

  assert.ok(
    result.collectionLatencyMs >= 0
  );
});

test('records unsuccessful HTTP responses', async () => {
  const collector = createAnomalyCollector({
    fetchImpl: async () =>
      json({}, 503),
  });

  const result = await collector.observeService({
    service: 'payment-service',
    stage: 'fault',
  });

  assert.equal(result.outcome, 'error');
  assert.match(result.error, /HTTP 503/);
  assert.equal(result.data, null);
});

test('records transport failures', async () => {
  const collector = createAnomalyCollector({
    fetchImpl: async () => {
      throw new Error('Connection failed');
    },
  });

  const result = await collector.observeService({
    service: 'payment-service',
    stage: 'normal',
  });

  assert.equal(result.outcome, 'error');
  assert.equal(result.error, 'Connection failed');
});

test('rejects malformed anomaly responses', async () => {
  const collector = createAnomalyCollector({
    fetchImpl: async () =>
      json(null),
  });

  const result = await collector.observeService({
    service: 'payment-service',
    stage: 'normal',
  });

  assert.equal(result.outcome, 'error');

  assert.match(
    result.error,
    /Invalid anomaly response/
  );
});

test('collects observations for all six services', async () => {
  const { collector, calls } = setup();

  const result = await collector.collectSnapshot({
    stage: 'normal',
  });

  assert.equal(result.expectedObservations, 6);
  assert.equal(result.successfulObservations, 6);
  assert.equal(result.failedObservations, 0);
  assert.equal(calls.length, 6);

  assert.deepEqual(
    result.observations.map(
      observation => observation.service
    ),
    SERVICES
  );
});

test('preserves partial snapshot failures', async () => {
  const collector = createAnomalyCollector({
    fetchImpl: async url => {
      if (url.endsWith('/payment-service')) {
        return json({}, 503);
      }

      return json();
    },
  });

  const result = await collector.collectSnapshot({
    stage: 'fault',
  });

  assert.equal(result.successfulObservations, 5);
  assert.equal(result.failedObservations, 1);
});

test('supports pre-cancelled observations', async () => {
  const { collector, calls } = setup();

  const controller = new AbortController();

  controller.abort();

  await assert.rejects(
    collector.collectSnapshot({
      stage: 'normal',
      signal: controller.signal,
    }),
    {
      name: 'AbortError',
    }
  );

  assert.equal(calls.length, 0);
});

test('monitor requires a stage provider', async () => {
  const { collector } = setup();

  await assert.rejects(
    collector.monitor(),
    /stage provider/
  );
});

test('monitor requires cancellation support', async () => {
  const { collector } = setup();

  await assert.rejects(
    collector.monitor({
      getStage: () => 'normal',
    }),
    /cancellation signal/
  );
});

test('monitor rejects excessive polling frequency', async () => {
  const { collector } = setup();

  await assert.rejects(
    collector.monitor({
      getStage: () => 'normal',
      signal: new AbortController().signal,
      intervalMs: 100,
    }),
    /Invalid observation interval/
  );
});

test('monitor records snapshots and stops safely', async () => {
  const { collector } = setup();

  const controller = new AbortController();

  const snapshots = [];

  const result = await collector.monitor({
    getStage: () => 'normal',
    signal: controller.signal,

    onSnapshot(snapshot) {
      snapshots.push(snapshot);

      controller.abort();
    },
  });

  assert.equal(result.snapshots, 1);
  assert.equal(result.successfulObservations, 6);
  assert.equal(result.stopped, true);
  assert.equal(snapshots.length, 1);
});

test('labels observations crossing stage boundaries', async () => {
  const { collector } = setup();

  const controller = new AbortController();

  let stageReads = 0;

  const result = await collector.monitor({
    signal: controller.signal,

    getStage() {
      stageReads++;

      return stageReads === 1
        ? 'normal'
        : 'fault';
    },

    onSnapshot(snapshot) {
      assert.equal(snapshot.stage, 'transition');

      assert.equal(
        snapshot.crossedStageBoundary,
        true
      );

      assert.ok(
        snapshot.observations.every(
          observation =>
            observation.stage === 'transition'
        )
      );

      controller.abort();
    },
  });

  assert.equal(result.transitionSnapshots, 1);
});

test('propagates evidence recording failures', async () => {
  const { collector } = setup();

  await assert.rejects(
    collector.monitor({
      getStage: () => 'normal',
      signal: new AbortController().signal,

      onSnapshot() {
        throw new Error('Evidence write failed');
      },
    }),
    /Evidence write failed/
  );
});