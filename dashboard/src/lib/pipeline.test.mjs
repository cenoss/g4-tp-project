import test from 'node:test';
import assert from 'node:assert/strict';
import { nextRun, pipelineSteps } from './pipeline.js';

const item = (kind, bucket, extra = {}) => ({ id: `${kind}:x${Math.random()}`, kind, bucket, group: bucket, need: bucket === 'done' ? 0 : 2, approvals: [], ...extra });

test('the next scheduled run, in Taipei time', () => {
  // Monday 14 Dec 2026, 00:30 UTC = 08:30 Taipei: the Monday run is still ahead today.
  assert.deepEqual(nextRun('evidence-analyst', new Date('2026-12-14T00:30:00Z')), { date: '2026-12-14', hour: 9 });
  assert.deepEqual(nextRun('evidence-analyst', new Date('2026-12-14T01:30:00Z')), { date: '2026-12-21', hour: 9 });
  assert.deepEqual(nextRun('business-strategist', new Date('2026-12-14T01:30:00Z')), { date: '2026-12-18', hour: 9 });
  // Sunday 23:30 UTC is already Monday in Taipei.
  assert.deepEqual(nextRun('research-synthesist', new Date('2026-12-17T23:30:00Z')), { date: '2026-12-18', hour: 9 });
});

test('the steps show where the week stands', () => {
  const jobs = [
    { id: 'J3', agent: 'business-strategist', status: 'queued' },
    { id: 'J2', agent: 'research-synthesist', status: 'done' },
    { id: 'J1', agent: 'evidence-analyst', status: 'done' },
  ];
  const items = [item('verdict', 'done'), item('outlet', 'changes'), item('rec', 'first'), item('brief', 'second')];
  const { steps, current } = pipelineSteps({ items, jobs, inboxCount: 0, briefs: [{ week: '2026-W50', status: 'draft' }] });
  const by = Object.fromEntries(steps.map((s) => [s.id, s]));
  assert.deepEqual(steps.map((s) => s.id), ['collect', 'h2', 'rate', 'h3', 'advise', 'h4', 'published']);
  assert.equal(by.collect.state, 'clear');
  assert.equal(by.h2.state, 'clear');
  assert.deepEqual([by.h3.state, by.h3.count, by.h3.changes], ['todo', 1, 1]);
  assert.deepEqual([by.advise.state, by.advise.count], ['todo', 1]);
  assert.deepEqual([by.h4.state, by.h4.count], ['todo', 2]);
  assert.deepEqual([by.published.state, by.published.week], ['todo', '2026-W50']);
  assert.equal(current, 'h3');
});

test('without a job list or inbox count the agent steps are unknown, not zero', () => {
  assert.equal(pipelineSteps({ jobs: [] }).steps[0].state, 'idle'); // never ran: not a green check
  const { steps, current } = pipelineSteps({ items: [], jobs: null, inboxCount: null });
  assert.equal(steps.find((s) => s.id === 'collect').state, 'unknown');
  assert.equal(steps.find((s) => s.id === 'h2').state, 'unknown');
  assert.equal(current, null);
});
