// node --test src/lib : the review queue. The fixture is today's 21 review records (review fields, keys and ratings only),
// so the counts the room shows on 11 Dec 2026 are pinned: 21 needing action, 29 sign-offs outstanding.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  displayOrder, forReviewer, freshScope, groupOf, itemHistory, logGap, matchesText, nextActionable, pendingRevision,
  queueCounts, reviewQueue, revisedFlag, ruleChecks,
} from './queue.js';

const D = '2026-12-06';
const signed = { status: 'approved', approvals: ['Peter'], approved_by: 'Peter', approved_date: D };
const verdict = (platform, extra = {}) => ({ platform, rated_date: D, cooperation_value: 'moderate', competition_pressure: 'moderate', verdict: 'both', reason_en: 'x', reason_zh: 'x', evidence_ids: [], ...signed, ...extra });
const outlet = (name, extra = {}) => ({ outlet: name, rated_date: D, market_commonality: 'moderate', resource_similarity: 'moderate', monitoring_priority: 'priority', awareness: 'moderate', motivation: 'moderate', capability: 'high', response_likelihood: 'moderate', profile: {}, evidence_ids: [], ...signed, ...extra });
const rec = (id, draft) => ({ rec_id: id, player: 'all', verdict: null, impact: 'high', feasibility: 'high', priority: 'do_first', action_en: `Do ${id}`, action_zh: `做 ${id}`, rationale_en: 'r', rationale_zh: 'r', goal_en: 'g', goal_zh: 'g', evidence_ids: [], ...(draft ? { status: 'draft', approved_by: null } : signed) });
const brief = (week, extra = {}) => ({ week, moves: [], status: 'draft', approved_by: null, headline_en: null, headline_zh: null, ...extra });

const today = () => ({
  verdicts: ['Google', 'Meta', 'LINE', 'YouTube'].map((p) => verdict(p)),
  outlets: [outlet('ETtoday', { status: 'draft', approvals: undefined, approved_by: undefined }), outlet('NOWnews'), outlet('TVBS'), outlet('SETN')],
  recommendations: ['001', '002', '003', '004', '005', '006', '007', '008', '009'].map((n) => rec(`REC-${n}`, ['002', '003', '004', '006'].includes(n))),
  watch_briefs: [brief('2026-W45'), brief('2026-W46'), brief('2026-W47'), brief('2026-W48', { status: 'approved', approved_by: 'Peter', headline_en: 'h', headline_zh: 'h' })],
  events: [], figures: [],
});
const LOG = ['rec:REC-001', 'verdict:Google:2026-12-06', 'outlet:NOWnews:2026-12-06', 'outlet:TVBS:2026-12-06', 'outlet:SETN:2026-12-06', 'verdict:Meta:2026-12-06',
  'verdict:LINE:2026-12-06', 'verdict:YouTube:2026-12-06', 'rec:REC-005', 'rec:REC-007', 'rec:REC-008', 'rec:REC-009']
  .map((item, i) => ({ time: `2026-12-06T14:${String(17 + Math.floor(i / 3)).padStart(2, '0')}:${String(10 + i).padStart(2, '0')}.000Z`, reviewer: 'Peter', item, decision: 'approve', job: null }));

test("today's data: 8 first, 13 second, 0 elsewhere, 21 needing action, 29 sign-offs outstanding", () => {
  const items = reviewQueue(today());
  assert.equal(items.length, 21);
  const c = queueCounts(items, LOG);
  assert.equal(c.first, 8); assert.equal(c.second, 13);
  assert.equal(c.changes, 0); assert.equal(c.rejected, 0); assert.equal(c.done, 0); assert.equal(c.revised, 0);
  assert.equal(c.needsAction, 21); assert.equal(c.open, 21); assert.equal(c.outstanding, 29);
  assert.deepEqual(c.incomplete, []);
  assert.equal(items.find((i) => i.id === 'outlet:ETtoday:2026-12-06').bucket, 'first'); // own outlet is a queue item (D2)
  const w48 = items.find((i) => i.id === 'brief:2026-W48');
  assert.equal(w48.bucket, 'second'); // only approved_by, no approvals array
  assert.deepEqual(w48.approvals, ['Peter']);
});

test('only the current round of a platform or outlet is in the queue', () => {
  const d = today();
  d.verdicts.push(verdict('Google', { rated_date: '2026-11-01', status: 'draft', approvals: [], approved_by: null }));
  const ids = reviewQueue(d).map((i) => i.id);
  assert.ok(ids.includes('verdict:Google:2026-12-06'));
  assert.ok(!ids.includes('verdict:Google:2026-11-01'));
});

test('buckets: change request, rejected (need 0), two sign-offs done, approved with no sign-off is first and flagged', () => {
  const d = today();
  d.recommendations[0] = { ...rec('REC-001', true), change_request: { by: 'Adam', note: 'n' } };
  d.recommendations[1] = { ...rec('REC-002', true), status: 'rejected', rejected_reason: 'no' };
  d.recommendations[2] = { ...rec('REC-003'), approvals: ['Peter', 'Bella'], approved_by: 'Peter, Bella' };
  d.recommendations[3] = { ...rec('REC-004'), approvals: [], approved_by: null, status: 'approved' };
  const items = reviewQueue(d);
  const at = (id) => items.find((i) => i.id === id);
  assert.equal(at('rec:REC-001').bucket, 'changes'); assert.equal(at('rec:REC-001').need, 2);
  assert.equal(at('rec:REC-002').bucket, 'rejected'); assert.equal(at('rec:REC-002').need, 0);
  assert.equal(at('rec:REC-003').bucket, 'done');
  assert.equal(at('rec:REC-004').bucket, 'first'); assert.equal(at('rec:REC-004').inconsistent, true);
  const c = queueCounts(items);
  assert.equal(c.changes, 1);
  assert.equal(c.needsAction, c.revised + c.second + c.first); // changes are outstanding but not "needs action"
  assert.equal(c.outstanding, items.filter((i) => ['first', 'second', 'changes'].includes(i.bucket)).reduce((s, i) => s + i.need, 0));
});

test('forReviewer: Peter can sign 8 and waits on 13; Adam can sign all 21', () => {
  const items = displayOrder(reviewQueue(today()), LOG);
  const p = forReviewer(items, 'Peter');
  assert.equal(p.canSign.length, 8); assert.equal(p.waiting.length, 13);
  const a = forReviewer(items, 'Adam');
  assert.equal(a.canSign.length, 21); assert.equal(a.waiting.length, 0);
});

test('display order: revised, second, first, changes, rejected, done; then kind order, then key', () => {
  const items = displayOrder(reviewQueue(today()), LOG);
  assert.deepEqual([...new Set(items.map((i) => i.group))], ['second', 'first']);
  assert.equal(items[0].id, 'verdict:Google:2026-12-06');
  assert.equal(items.findIndex((i) => i.group === 'first'), 13);
  assert.equal(items[13].id, 'outlet:ETtoday:2026-12-06');
});

test('nextActionable skips items the reviewer signed and change-requested items, wraps, and returns null when none are left', () => {
  const d = today();
  d.recommendations[1] = { ...rec('REC-002', true), change_request: { by: 'Adam', note: 'n' } };
  const items = displayOrder(reviewQueue(d), LOG);
  // Peter signed every second-sign-off item; from the first "second" item his next is the first draft he can act on.
  assert.equal(nextActionable(items, 'verdict:Google:2026-12-06', 'Peter').id, 'outlet:ETtoday:2026-12-06');
  // From the last item it wraps; REC-002 (changes) is never offered.
  const last = items.filter((i) => i.group === 'first').at(-1).id;
  const n = nextActionable(items, last, 'Peter');
  assert.notEqual(n.id, 'rec:REC-002');
  assert.equal(n.id, 'outlet:ETtoday:2026-12-06');
  // Nothing left for someone who signed everything actionable.
  const allSigned = items.map((i) => ({ ...i, approvals: [...i.approvals, 'Bella'] }));
  assert.equal(nextActionable(allSigned, items[0].id, 'Bella'), null);
  // With the order from before the decision, "next" follows where the reviewer was.
  const prev = items.map((i) => i.id);
  const after = displayOrder(reviewQueue(d).filter((i) => i.id !== 'verdict:Meta:2026-12-06'), LOG);
  assert.equal(nextActionable(after, 'verdict:Meta:2026-12-06', 'Adam', prev).id, 'verdict:YouTube:2026-12-06'); // keys sort Google, LINE, Meta, YouTube
});

test('a failed file is listed in incomplete', () => {
  const d = today();
  delete d.recommendations;
  const c = queueCounts(reviewQueue(d), [], { recommendations: '404' });
  assert.deepEqual(c.incomplete, ['recommendations']);
});

test('ruleChecks: contradicting verdict, brief with an unknown event, missing headline_zh, unknown evidence', () => {
  const d = today();
  d.verdicts[0] = verdict('Google', { verdict: 'partner' });
  d.events = [{ event_id: 'EV-1', checked_by: 'Peter' }];
  d.watch_briefs[0] = brief('2026-W45', { moves: [{ event_id: 'EV-404', rec_ids: [] }], headline_en: 'Only English' });
  d.recommendations[0] = { ...rec('REC-001'), evidence_ids: ['EV-1', 'EV-999'] };
  const items = reviewQueue(d);
  const at = (id) => items.find((i) => i.id === id);
  assert.deepEqual(ruleChecks(at('verdict:Google:2026-12-06'), d), ['rule_verdict_mismatch']);
  assert.deepEqual(ruleChecks(at('brief:2026-W45'), d), ['rule_brief_unknown_event', 'rule_missing_language']);
  assert.deepEqual(ruleChecks(at('rec:REC-001'), d), ['rule_unknown_evidence']);
  assert.deepEqual(ruleChecks(at('verdict:Meta:2026-12-06'), d), []);
});

test('history: itemHistory newest first, revisedFlag cleared by a later approve, logGap only on W48', () => {
  const items = reviewQueue(today());
  const rows = [...LOG,
    { time: '2026-12-11T07:00:00.000Z', reviewer: 'Adam', item: 'rec:REC-003', decision: 'request_changes', job: null },
    { time: '2026-12-11T07:02:00.000Z', reviewer: 'business-strategist', item: 'rec:REC-003', decision: 'revised', job: 'J-20261211150200-001' }];
  assert.equal(itemHistory('rec:REC-003', rows)[0].decision, 'revised');
  const flag = revisedFlag('rec:REC-003', rows, [{ id: 'J-20261211150200-001', fields: { 'rec:REC-003': ['action_en'] } }]);
  assert.deepEqual(flag, { at: '2026-12-11T07:02:00.000Z', agent: 'business-strategist', job: 'J-20261211150200-001', fields: ['action_en'] });
  assert.equal(groupOf(items.find((i) => i.id === 'rec:REC-003'), rows), 'revised');
  const later = [...rows, { time: '2026-12-11T08:00:00.000Z', reviewer: 'Bella', item: 'rec:REC-003', decision: 'approve', job: null }];
  assert.equal(revisedFlag('rec:REC-003', later), null);
  const gaps = items.filter((i) => logGap(i, LOG)).map((i) => i.id);
  assert.deepEqual(gaps, ['brief:2026-W48']);
});

test('freshScope: Research Synthesist checks 1 draft, Business Strategist 7, Evidence Analyst tags', () => {
  const items = reviewQueue(today());
  assert.equal(freshScope(items, 'research-synthesist').length, 1);
  assert.equal(freshScope(items, 'business-strategist').length, 7);
  assert.equal(freshScope(items, 'evidence-analyst'), null);
});

test('text filter and pending revision', () => {
  const items = reviewQueue(today());
  assert.equal(items.filter((i) => matchesText(i, 'rec-00')).length, 9);
  assert.equal(items.filter((i) => matchesText(i, 'ettoday')).length, 1);
  const jobs = [{ id: 'J-1', type: 'revise', item: 'rec:REC-003', status: 'queued' }, { id: 'J-2', type: 'revise', item: 'rec:REC-004', status: 'done' }];
  assert.equal(pendingRevision('rec:REC-003', jobs).id, 'J-1');
  assert.equal(pendingRevision('rec:REC-004', jobs), null);
});
