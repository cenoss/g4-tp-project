import test from 'node:test';
import assert from 'node:assert/strict';
import { ROOM_TABS, gateOfKind, itemHash, jobSection, legacyRoomHash } from './roomNav.js';

test('the room tabs follow the weekly flow', () => {
  assert.deepEqual(ROOM_TABS.map((s) => s.id ?? 'overview'),
    ['overview', 'evidence-analyst', 'h2', 'research-synthesist', 'h3', 'business-strategist', 'h4', 'history']);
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

test('every room page, pipeline step and item kind has a colour stage that room.css paints', async () => {
  const { STAGES, stageOf, STEP_STAGE, stageOfKind, ROOM_TABS, EXTRA_SECTIONS } = await import('./roomNav.js');
  const { readFileSync } = await import('node:fs');
  const css = readFileSync(new URL('../review/room.css', import.meta.url), 'utf8');
  for (const s of STAGES) assert.ok(css.includes(`[data-stage='${s}']`), `room.css paints ${s}`);
  for (const id of [...ROOM_TABS.map((s) => s.id), ...EXTRA_SECTIONS]) assert.ok(STAGES.includes(stageOf(id)), String(id));
  for (const st of Object.values(STEP_STAGE)) assert.ok(STAGES.includes(st), st);
  assert.deepEqual(['move', 'figure', 'verdict', 'outlet', 'rec', 'brief'].map(stageOfKind), ['h2', 'h2', 'h3', 'h3', 'h4', 'h4']);
});
