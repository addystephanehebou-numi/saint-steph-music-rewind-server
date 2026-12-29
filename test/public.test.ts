// Fake, offline S3 settings: signing a URL is local math, so no network or real keys are used.
process.env.S3_REGION = 'us-east-2';
process.env.S3_BUCKET = 'test-bucket';
process.env.S3_ACCESS_KEY_ID = 'AKIATESTTESTTESTTEST';
process.env.S3_SECRET_ACCESS_KEY = 'test-secret-test-secret-test-secret-test';

import { test } from 'node:test';
import assert from 'node:assert/strict';
const { buildApp } = await import('../src/build-app.js');
const { toResponse } = await import('../src/lib/toResponse.js');

const file = (id: string, ext: string) => ({ id, name: `x.${ext}`, storageKey: `rewinds/2026/${id}.${ext}`, type: 'x', size: 1, createdAt: new Date() });

const row = {
  id: '5b1c8a3e-1d2f-4a6b-9c8d-7e6f5a4b3c2d', artistId: 'a0000000-0000-4000-8000-000000000000', year: 2026,
  artist: { id: 'a0000000-0000-4000-8000-000000000000', name: 'Test', gender: 'female', role: 'artist', hairstyle: 'braids', skinTone: 'tone4', createdAt: new Date(), updatedAt: new Date() },
  openingHeadline: 'We locked tf in',
  heroStatLabel: null, heroStatValue: null, firstDay: new Date('2026-03-14T00:00:00Z'), mood: null, signatureKey: null,
  signatureTempoRangeStart: null, signatureTempoRangeEnd: null, busiestMonth: null, firstRecordTitle: null, oneLinerAboutHours: null,
  overallRating: 94, attribute1Rating: 96, attribute2Rating: 91, attribute3Rating: 97, attribute4Rating: 89, attribute5Rating: 93,
  playerBuild: 'Floor General', playerPosition: 'PG', height: `5'7"`, signatureSkillGift: 'Fire Vocals',
  sunSign: 'leo', sunSignDescription: 'Core style', moonSign: 'pisces', moonSignDescription: 'Songwriting soul', risingSign: 'cancer', risingSignDescription: 'Brand',
  favoriteLyric: 'A line', favoriteCreativeMoment: null, funnyMoment: null, nextChapterCTA: 'Next',
  videoFileId: 'v0000000-0000-4000-8000-000000000000',
  videoFile: file('v0000000-0000-4000-8000-000000000000', 'mp4'),
  demos: [{ id: 'd1', rewindId: 'r', fileId: 'f1', title: 'One', rank: 1, note: null, duration: 24, file: file('f1', 'm4a') }],
  photos: [
    { id: 'p1', rewindId: 'r', kind: 'cover', fileId: 'c1', caption: null, file: file('c1', 'webp') },
    { id: 'p2', rewindId: 'r', kind: 'favorite', fileId: null, caption: 'Words only', file: null },
  ],
  events: [], createdAt: new Date(), updatedAt: new Date(),
};

test('the public response carries no private fields', async () => {
  const r = await toResponse(row as never);
  const keys = new Set<string>();
  const walk = (v: unknown) => {
    if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { keys.add(k); walk(x); }
  };
  walk(r);
  for (const banned of ['gender', 'role', 'artistId', 'storageKey', 'fileId', 'videoFileId', 'createdAt']) assert.ok(!keys.has(banned), banned);
  assert.deepEqual(Object.keys(r.artist).sort(), ['hairstyle', 'name', 'skinTone']);
  assert.equal(r.stats.firstDay, '2026-03-14');
  assert.match(r.demos[0].url, /^https:\/\/test-bucket\.s3\.us-east-2\.amazonaws\.com\/.+X-Amz-Expires=43200/);
  assert.deepEqual(r.favorites.moment, { caption: 'Words only', photoUrl: null });
  assert.deepEqual(Object.keys(r.video ?? {}), ['url']);
  assert.ok(Date.parse(r.mediaExpiresAt) > Date.now() + 11.9 * 3600_000);
});

test('female artists get the Zodiac only', async () => {
  assert.equal((await toResponse(row as never)).identity.zodiacOnly, true);
  const male = { ...row, artist: { ...row.artist, gender: 'male' } };
  assert.equal((await toResponse(male as never)).identity.zodiacOnly, false);
});

test('a badly formed id is a 404, with no database needed', async (t) => {
  const app = buildApp();
  t.after(() => app.close());
  const get = await app.inject({ method: 'GET', url: '/api/rewinds/not-a-uuid' });
  assert.equal(get.statusCode, 404);
  assert.deepEqual(get.json(), { error: 'Not found' });
  const post = await app.inject({ method: 'POST', url: '/api/rewinds/not-a-uuid/events', payload: { type: 'opened', sessionId: crypto.randomUUID() } });
  assert.equal(post.statusCode, 404);
});

test('events are checked before anything is saved', async (t) => {
  const app = buildApp();
  t.after(() => app.close());
  const url = `/api/rewinds/${row.id}/events`, sessionId = crypto.randomUUID();
  for (const payload of [
    { type: 'opened', cardType: 'stats', sessionId },
    { type: 'card_seen', sessionId },
    { type: 'card_seen', cardType: 'nope', sessionId },
    { type: 'opened', sessionId: 'x' },
    { type: 'bought', sessionId },
    { type: 'opened', sessionId, extra: 1 },
  ]) {
    const res = await app.inject({ method: 'POST', url, payload });
    assert.equal(res.statusCode, 400, JSON.stringify(payload));
  }
});
