'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  createFaultController,
} = require('../lib/fault-controller');

const {
  createFaultControlHandlers,
} = require('../lib/fault-control-handler');

const TOKEN = 'test-only-token-12345678901234567890';

function setup(t, enabled = true) {
  const controller = createFaultController({
    enabled,
  });

  t.after(() => controller.clear());

  const handlers = createFaultControlHandlers({
    controller,
    token: TOKEN,
  });

  const req = {
    socket: {
      remoteAddress: '127.0.0.1',
    },
    headers: {
      'x-chaos-token': TOKEN,
    },
    body: {
      type: 'http_500',
      durationMs: 1000,
    },
  };

  const res = {
    statusCode: 200,
    body: null,

    status(code) {
      this.statusCode = code;
      return this;
    },

    json(body) {
      this.body = body;
      return this;
    },
  };

  return {
    controller,
    handlers,
    req,
    res,
  };
}

test('rejects short control tokens', () => {
  const controller = createFaultController({
    enabled: true,
  });

  assert.throws(
    () => createFaultControlHandlers({
      controller,
      token: 'short',
    }),
    /at least 32/
  );
});

test('disabled chaos endpoints return 404', (t) => {
  const { handlers, req, res } = setup(t, false);

  handlers.authorize(req, res, () => {
    assert.fail('Authorization should fail');
  });

  assert.equal(res.statusCode, 404);
});

test('rejects non-loopback connections', (t) => {
  const { handlers, req, res } = setup(t);

  req.socket.remoteAddress = '192.168.1.20';

  handlers.authorize(req, res, () => {
    assert.fail('Authorization should fail');
  });

  assert.equal(res.statusCode, 403);
});

test('does not trust forwarded IP headers', (t) => {
  const { handlers, req, res } = setup(t);

  req.socket.remoteAddress = '192.168.1.20';
  req.headers['x-forwarded-for'] = '127.0.0.1';

  handlers.authorize(req, res, () => {
    assert.fail('Authorization should fail');
  });

  assert.equal(res.statusCode, 403);
});

test('rejects missing tokens', (t) => {
  const { handlers, req, res } = setup(t);

  delete req.headers['x-chaos-token'];

  handlers.authorize(req, res, () => {
    assert.fail('Authorization should fail');
  });

  assert.equal(res.statusCode, 401);
});

test('rejects incorrect tokens', (t) => {
  const { handlers, req, res } = setup(t);

  req.headers['x-chaos-token'] = 'incorrect';

  handlers.authorize(req, res, () => {
    assert.fail('Authorization should fail');
  });

  assert.equal(res.statusCode, 401);
});

test('accepts authenticated loopback requests', (t) => {
  const { handlers, req, res } = setup(t);

  for (const address of [
    '127.0.0.1',
    '::1',
    '::ffff:127.0.0.1',
  ]) {
    req.socket.remoteAddress = address;

    let calls = 0;

    handlers.authorize(req, res, () => calls++);

    assert.equal(calls, 1);
  }
});

test('returns initial fault status', (t) => {
  const { handlers, req, res } = setup(t);

  handlers.status(req, res);

  assert.equal(res.body.enabled, true);
  assert.equal(res.body.activeFault, null);
});

test('activates a valid fault', (t) => {
  const {
    handlers, controller, req, res,
  } = setup(t);

  handlers.activate(req, res);

  assert.equal(res.statusCode, 201);

  assert.equal(
    controller.getActiveFault().type,
    'http_500'
  );
});

test('rejects overlapping faults', (t) => {
  const { handlers, req, res } = setup(t);

  handlers.activate(req, res);
  handlers.activate(req, res);

  assert.equal(res.statusCode, 409);
});

test('rejects invalid fault configuration', (t) => {
  const { handlers, req, res } = setup(t);

  req.body.durationMs = 999999;

  handlers.activate(req, res);

  assert.equal(res.statusCode, 400);
});

test('rejects unexpected request fields', (t) => {
  const { handlers, req, res } = setup(t);

  req.body.extra = true;

  handlers.activate(req, res);

  assert.equal(res.statusCode, 400);
});

test('rejects malformed request bodies', (t) => {
  const { handlers, req, res } = setup(t);

  for (const body of [
    null,
    undefined,
    [],
    'invalid',
  ]) {
    req.body = body;

    handlers.activate(req, res);

    assert.equal(res.statusCode, 400);
  }
});

test('clears an active fault', (t) => {
  const {
    handlers, controller, req, res,
  } = setup(t);

  handlers.activate(req, res);
  handlers.clear(req, res);

  assert.equal(res.body.activeFault, null);
  assert.equal(controller.getActiveFault(), null);
});

test('clearing an inactive fault is safe', (t) => {
  const { handlers, req, res } = setup(t);

  handlers.clear(req, res);
  handlers.clear(req, res);

  assert.equal(res.body.activeFault, null);
});
