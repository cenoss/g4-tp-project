import test from 'node:test';
import assert from 'node:assert/strict';
import { isNewMove, rollVisit, sinceCounts } from './visits.js';

const empty = { reviewed: {}, followed: {}, lastDay: null, previousDay: null, seenRecIds: [], seenRecToday: [] };

test('first visit: no previous day, so nothing is new and no counts are computed', () => {
  const s = rollVisit(empty, '2026-12-11');
  assert.equal(s.previousDay, null);
  assert.equal(s.lastDay, '2026-12-11');
  assert.deepEqual(sinceCounts({ previousDay: s.previousDay, moves: [{ event_date: '2026-12-10' }] }), {});
});

test('reloading on the same day keeps the previous day (New tags do not vanish)', () => {
  const day2 = rollVisit({ ...empty, lastDay: '2026-12-01' }, '2026-12-11');
  assert.equal(day2.previousDay, '2026-12-01');
  const reload = rollVisit(day2, '2026-12-11');
  assert.equal(reload.previousDay, '2026-12-01');
  assert.equal(reload.lastDay, '2026-12-11');
});

test('a new calendar day moves the comparison day and folds the cards seen today into the baseline', () => {
  const s = rollVisit({ ...empty, lastDay: '2026-12-11', previousDay: '2026-12-01', seenRecIds: ['A'], seenRecToday: ['B'] }, '2026-12-12');
  assert.equal(s.previousDay, '2026-12-11');
  assert.deepEqual(s.seenRecIds.sort(), ['A', 'B']);
  assert.deepEqual(s.seenRecToday, []);
});

test('marks written by the old build (only lastVisit) still give a previous day', () => {
  const s = rollVisit({ ...empty, lastVisit: '2026-11-30' }, '2026-12-11');
  assert.equal(s.previousDay, '2026-11-30');
});

test('a move is new when checked (else happened) after the previous day', () => {
  assert.equal(isNewMove('2026-12-01', { event_date: '2026-11-20', checked_date: '2026-12-02' }), true);
  assert.equal(isNewMove('2026-12-01', { event_date: '2026-12-02' }), true);
  assert.equal(isNewMove('2026-12-01', { event_date: '2026-12-01' }), false);
  assert.equal(isNewMove(null, { event_date: '2026-12-02' }), false);
});

test('counts come from the data; a count that cannot be computed is left out, not 0', () => {
  const c = sinceCounts({
    previousDay: '2026-12-01',
    moves: [{ event_date: '2026-12-02' }, { event_date: '2026-11-01' }],
    recs: [{ rec_id: 'A' }, { rec_id: 'C' }], seenRecIds: ['A'],
    briefs: [{ run_date: '2026-12-06' }, { run_date: '2026-11-29' }],
  });
  assert.equal(c.moves, 1);
  assert.equal(c.cards, 1);
  assert.equal(c.briefs.length, 1);
  assert.equal('ratings' in c, false);
});
