// node --test scripts/review : the room's item ids (src/lib/queue.js) must equal the server's (items.mjs), or a decision
// from the room would name an item the server cannot find.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ITEM_KEY, OWNER } from '../../src/lib/queue.js';
import { KINDS } from './items.mjs';

const data = (file) => JSON.parse(readFileSync(new URL(`../../public/data/${file}`, import.meta.url), 'utf8'));

test('ITEM_KEY and OWNER match items.mjs KINDS for every record in public/data', () => {
  assert.deepEqual(Object.keys(ITEM_KEY).sort(), Object.keys(KINDS).sort());
  for (const [kind, spec] of Object.entries(KINDS)) {
    assert.equal(OWNER[kind], spec.agent);
    for (const r of data(spec.file)) assert.equal(ITEM_KEY[kind](r), spec.key(r));
  }
});
