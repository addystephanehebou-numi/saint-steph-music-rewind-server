// A throwaway password and secret, set before the app reads its env. No database is touched:
// every request here is refused before it gets that far.
import { randomBytes, scryptSync } from 'node:crypto';
const salt = randomBytes(16);
process.env.ADMIN_PASSWORD_HASH = `${salt.toString('hex')}:${scryptSync('right-password-123', salt, 64).toString('hex')}`;
process.env.SESSION_SECRET = randomBytes(32).toString('hex');
process.env.SITE_URL = 'http://localhost:3000';

import { test } from 'node:test';
import assert from 'node:assert/strict';
const { buildApp } = await import('../src/build-app.js');

const RID = '5b1c8a3e-1d2f-4a6b-9c8d-7e6f5a4b3c2d';
const ORIGIN = { origin: 'http://localhost:3000' };
const ROUTES: [string, string][] = [
  ['GET', '/api/admin/rewinds'], ['POST', '/api/admin/rewinds'], ['GET', `/api/admin/rewinds/${RID}`],
  ['PATCH', `/api/admin/rewinds/${RID}`], ['DELETE', `/api/admin/rewinds/${RID}`],
  ['POST', '/api/admin/files/upload-url'], ['POST', '/api/admin/logout'], ['GET', '/api/admin/session'],
];

test('every admin route but login is 401 when signed out', async (t) => {
  const app = buildApp();
  t.after(() => app.close());
  for (const [method, url] of ROUTES) {
    const res = await app.inject({ method: method as never, url, headers: ORIGIN, payload: method === 'GET' || method === 'DELETE' ? undefined : {} });
    assert.equal(res.statusCode, 401, `${method} ${url}`);
  }
  const forged = await app.inject({ method: 'GET', url: '/api/admin/rewinds', headers: { cookie: `rw_admin=${Date.now() + 1e9}.forged` } });
  assert.equal(forged.statusCode, 401);
});

test('login: wrong password, wrong origin, then a signed cookie that works', async (t) => {
  const app = buildApp();
  t.after(() => app.close());
  const wrong = await app.inject({ method: 'POST', url: '/api/admin/login', headers: ORIGIN, payload: { password: 'nope' } });
  assert.equal(wrong.statusCode, 401);
  const cross = await app.inject({ method: 'POST', url: '/api/admin/login', headers: { origin: 'https://elsewhere.example' }, payload: { password: 'right-password-123' } });
  assert.equal(cross.statusCode, 403);
  const ok = await app.inject({ method: 'POST', url: '/api/admin/login', headers: ORIGIN, payload: { password: 'right-password-123' } });
  assert.equal(ok.statusCode, 204);
  const cookie = String(ok.headers['set-cookie']);
  assert.match(cookie, /^rw_admin=\d+\.[\w-]+; Path=\/; HttpOnly; SameSite=Strict; Max-Age=604800/);
  const pair = cookie.split(';')[0];
  const session = await app.inject({ method: 'GET', url: '/api/admin/session', headers: { cookie: pair } });
  assert.equal(session.statusCode, 200);
  // Signed in, but a change from another site is still refused.
  const csrf = await app.inject({ method: 'POST', url: '/api/admin/files/upload-url', headers: { cookie: pair, origin: 'https://elsewhere.example' }, payload: {} });
  assert.equal(csrf.statusCode, 403);
  // Upload rules are checked before anything is stored.
  const heic = await app.inject({ method: 'POST', url: '/api/admin/files/upload-url', headers: { cookie: pair, ...ORIGIN }, payload: { name: 'a.heic', type: 'image/heic', size: 10 } });
  assert.deepEqual(heic.json(), { error: 'Convert this to JPEG', field: 'type' });
  const big = await app.inject({ method: 'POST', url: '/api/admin/files/upload-url', headers: { cookie: pair, ...ORIGIN }, payload: { name: 'v.mp4', type: 'video/mp4', size: 61 * 1024 * 1024 } });
  assert.equal(big.json().field, 'size');
  // A tampered expiry breaks the signature.
  const [, value] = pair.split('=');
  const tampered = `rw_admin=${Number(value.split('.')[0]) + 1}.${value.split('.')[1]}`;
  assert.equal((await app.inject({ method: 'GET', url: '/api/admin/session', headers: { cookie: tampered } })).statusCode, 401);
});
