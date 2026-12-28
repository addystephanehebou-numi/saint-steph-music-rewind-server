import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from '../src/build-app.js';

test('health answers with privacy headers', async (t) => {
  const app = buildApp();
  t.after(() => app.close());
  const res = await app.inject({ method: 'GET', url: '/api/health' });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.json(), { ok: true });
  assert.equal(res.headers['referrer-policy'], 'no-referrer');
  assert.equal(res.headers['x-robots-tag'], 'noindex, nofollow');
  assert.equal(res.headers['cache-control'], 'private, no-store');
});

test('unknown routes are a plain 404', async (t) => {
  const app = buildApp();
  t.after(() => app.close());
  const res = await app.inject({ method: 'GET', url: '/api/nope' });
  assert.equal(res.statusCode, 404);
  assert.deepEqual(res.json(), { error: 'Not found' });
});
