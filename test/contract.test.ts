import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

// The API and the frontend share one contract. Both repos keep a copy; they must stay identical.
const CLIENT = new URL('../../saint-steph-music-rewind-client-web/src/lib/', import.meta.url);
const SERVER = new URL('../src/lib/', import.meta.url);

for (const file of ['rewind.types.ts', 'rewind.constants.ts', 'admin.types.ts']) {
  test(`${file} matches the frontend copy`, { skip: !existsSync(new URL(file, CLIENT)) && 'frontend repo not next to this one' }, () => {
    assert.equal(readFileSync(new URL(file, SERVER), 'utf8'), readFileSync(new URL(file, CLIENT), 'utf8'));
  });
}
