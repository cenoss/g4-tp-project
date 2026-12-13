// node --test src/lib : H2 inbox drafts survive reloads (AC9).
import test from 'node:test';
import assert from 'node:assert/strict';
import { applySummary, clearSent, dirtyCount, mergeAfterReload, setEdit, valueOf } from './inboxDraft.js';

const row = (id, extra = {}) => ({ kind: 'event', id, ok: '', note: '', fix_actor: '', fix_signal: '', fix_relevance: '', fix_responds_to: '', ...extra });

test('AC9: edits survive a reload when rows are rebuilt with the same keys', () => {
  const rows = [row('EV-1'), row('EV-2'), row('EV-3')];
  let e = {};
  e = setEdit(e, rows[0], 'ok', 'y');
  e = setEdit(e, rows[1], 'ok', 'n');
  e = setEdit(e, rows[2], 'note', 'check date');
  assert.equal(dirtyCount(e), 3);
  const rebuilt = rows.map((r) => ({ ...r })); // npm run review rebuilt review.csv
  const { edits, dropped } = mergeAfterReload(e, rebuilt);
  assert.deepEqual(edits, e);
  assert.equal(dropped, 0);
});

test('an edit equal to the new saved value is dropped; an edit for a vanished row is counted as dropped', () => {
  const rows = [row('EV-1'), row('EV-2')];
  let e = setEdit({}, rows[0], 'ok', 'y');
  e = setEdit(e, rows[1], 'ok', 'n');
  const { edits, dropped } = mergeAfterReload(e, [row('EV-1', { ok: 'y' })]);
  assert.deepEqual(edits, {});
  assert.equal(dropped, 1);
});

test('setEdit back to the saved value removes the edit', () => {
  const r = row('EV-1', { ok: 'y' });
  const e = setEdit(setEdit({}, r, 'ok', 'n'), r, 'ok', 'y');
  assert.deepEqual(e, {});
});

test('clearSent keeps a value typed after the snapshot', () => {
  const sent = { 'event:EV-1': { ok: 'y', note: 'a' } };
  const now = { 'event:EV-1': { ok: 'y', note: 'ab' }, 'event:EV-2': { ok: 'n' } };
  assert.deepEqual(clearSent(now, sent), { 'event:EV-1': { note: 'ab' }, 'event:EV-2': { ok: 'n' } });
});

test('applySummary counts keep (events, figures), drop, fixed and undecided, accepting yes/no/Y/N', () => {
  const rows = [row('EV-1', { ok: 'yes' }), row('EV-2', { ok: 'N' }), { ...row('FIG-1'), kind: 'figure', ok: 'Y' }, row('EV-3'), row('EV-4', { ok: 'y', fix_actor: 'Google' })];
  const e = setEdit({}, rows[3], 'ok', 'no');
  assert.deepEqual(applySummary(rows, e), { keep: 3, keepEvents: 2, keepFigures: 1, drop: 2, fixed: 1, undecided: 0 });
  assert.deepEqual(applySummary(rows), { keep: 3, keepEvents: 2, keepFigures: 1, drop: 1, fixed: 1, undecided: 1 });
  assert.equal(valueOf(rows[0], 'ok', {}), 'y');
});
