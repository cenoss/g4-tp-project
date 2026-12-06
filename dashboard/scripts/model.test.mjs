import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { breaksResponseRule, suggestedResponse } from '../src/lib/model.js';
import { anyApprovedByOne, approvedLabel, approversOf } from '../src/lib/approval.js';

const data = (f) => JSON.parse(fs.readFileSync(new URL(`../public/data/${f}`, import.meta.url), 'utf8'));
const round = (platform, verdict, rated_date = '2026-12-06') => ({ platform, verdict, rated_date });
const move = (actor, relevance, event_date = '2026-11-13') => ({ actor, relevance, event_date });

test('a platform rated Partner or Both is answered by cooperating, whatever the move relevance', () => {
  for (const verdict of ['partner', 'both']) {
    for (const relevance of ['high', 'moderate']) {
      assert.equal(suggestedResponse(move('Google', relevance), [round('Google', verdict)]), 'cooperate_adapt');
    }
  }
});

test('a verdict rated after the move still applies to it; the relevance fallback is dropped', () => {
  assert.equal(suggestedResponse(move('Google', 'high', '2026-09-17'), [round('Google', 'both')]), 'cooperate_adapt');
  assert.equal(suggestedResponse(move('Meta', 'high'), [round('Meta', 'none')]), null);
  assert.equal(suggestedResponse(move('Meta', 'moderate'), [round('Meta', 'rival')]), null);
});

test('without a verdict, or for a rival outlet, relevance still stands in for motivation', () => {
  assert.equal(suggestedResponse(move('Google', 'high'), []), 'respond_fast');
  assert.equal(suggestedResponse(move('TVBS', 'moderate'), [round('Google', 'both')]), 'respond_selectively');
  assert.equal(suggestedResponse(move('SETN', 'low'), []), 'monitor');
});

test('a fast or selective response to a Both platform breaks the rule', () => {
  assert.equal(breaksResponseRule(move('LINE', 'high', '2026-11-13'), 'respond_fast', [round('LINE', 'both')]), true);
  assert.equal(breaksResponseRule(move('LINE', 'high', '2026-11-13'), 'cooperate_adapt', [round('LINE', 'both')]), false);
});

test('every response stored in a weekly brief for a platform with a Partner or Both verdict follows the rule', () => {
  const events = new Map(data('events.json').map((e) => [e.event_id, e]));
  const verdicts = data('verdicts.json');
  for (const b of data('watch_briefs.json')) {
    for (const m of b.moves) {
      const e = events.get(m.event_id);
      if (e.relevance === 'low') continue;
      const s = suggestedResponse(e, verdicts);
      if (s === 'cooperate_adapt') assert.equal(m.response, s, `${b.week} ${m.event_id}`);
      assert.equal(breaksResponseRule(e, m.response, verdicts), false, `${b.week} ${m.event_id}`);
    }
  }
});

test('an item approved by one member says so; two members read as before; the Harbor note shows only while one exists', () => {
  const t = (key, p) => (key === 'approvedByOne' ? `Approved by ${p.who} (one reviewer; second review pending)` : 'Approved by');
  assert.equal(approvedLabel(t, approversOf('Peter')), 'Approved by Peter (one reviewer; second review pending)');
  assert.equal(approvedLabel(t, approversOf('Peter, Helena')), 'Approved by: Peter, Helena');
  assert.equal(approvedLabel(t, approversOf(null)), 'Approved by: —');
  const two = { status: 'approved', approved_by: 'Peter, Helena' };
  const one = { status: 'approved', approved_by: 'Peter' };
  assert.equal(anyApprovedByOne({ watch_briefs: [two], recommendations: [{ status: 'draft', approved_by: null }] }, {}), false);
  assert.equal(anyApprovedByOne({ watch_briefs: [two, one] }, {}), true);
  assert.equal(anyApprovedByOne({}, { headline_status: 'approved', headline_approved_by: 'Peter' }), true); // the Harbor headline counts too
  assert.equal(anyApprovedByOne({}, { headline_en: 'x' }), false); // the sample manifest has no review state
});
