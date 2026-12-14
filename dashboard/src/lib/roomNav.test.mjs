import test from 'node:test';
import assert from 'node:assert/strict';
import { ROOM_TABS, gateOfKind, itemHash, jobSection, legacyRoomHash } from './roomNav.js';

test('the room tabs follow the weekly flow', () => {
  assert.deepEqual(ROOM_TABS.map((s) => s.id ?? 'overview'),
    ['overview', 'h2', 'h3', 'h4', 'evidence-analyst', 'research-synthesist', 'business-strategist', 'history']);
});

test('items open in their gate', () => {
  assert.equal(gateOfKind('verdict'), 'h3');
  assert.equal(gateOfKind('outlet'), 'h3');
  assert.equal(gateOfKind('rec'), 'h4');
  assert.equal(gateOfKind('brief'), 'h4');
  assert.equal(itemHash('brief:2026-W50'), '#/review/h4?item=brief:2026-W50');
  assert.equal(jobSection({ agent: 'research-synthesist' }), 'research-synthesist');
  assert.equal(jobSection({ agent: 'npm' }), 'runs');
});

test('older room links still lead to the right place', () => {
  assert.equal(legacyRoomHash(undefined, 'item=verdict:Google&bucket=done'), '#/review/h3?item=verdict:Google&bucket=done');
  assert.equal(legacyRoomHash(undefined, 'item=rec:REC-001'), '#/review/h4?item=rec:REC-001');
  assert.equal(legacyRoomHash(undefined, 'kind=brief'), '#/review/h4?kind=brief');
  assert.equal(legacyRoomHash(undefined, 'bucket=first'), '#/review/queue?bucket=first');
  assert.equal(legacyRoomHash('inbox', ''), '#/review/h2');
  assert.equal(legacyRoomHash(undefined, ''), null);
  assert.equal(legacyRoomHash('runs', 'job=J1'), null);
  assert.equal(legacyRoomHash('h3', 'item=verdict:Google'), null);
});
