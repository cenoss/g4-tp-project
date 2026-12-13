// node --test scripts/review : the published decisions history drops every note and every malformed row.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { REVIEWER_PATTERN, decisionsCsvPath, publishDecisions } from './decisions.mjs';

const HEAD = 'time,reviewer,item_id,decision,note\n';

test('notes never reach the output, even with commas, quotes and a newline', () => {
  const csv = `${HEAD}"2026-12-06T14:17:30.651Z","Bella","rec:REC-002","reject","Secret, ""candid""\nsecond line"\n`;
  const out = publishDecisions(csv);
  assert.equal(out.rows.length, 1);
  assert.deepEqual(Object.keys(out.rows[0]), ['time', 'reviewer', 'item', 'decision', 'job']);
  assert.ok(!JSON.stringify(out).includes('Secret'));
  assert.ok(!JSON.stringify(out).includes('candid'));
  assert.equal(out.complete, false);
});

test('malformed rows are dropped and counted', () => {
  const csv = `${HEAD}"2026-12-06T14:17:30Z","Peter","rec:REC-001","delete",""
"not a time","Peter","rec:REC-001","approve",""
"2026-12-06T14:17:30Z","<script>","rec:REC-001","approve",""
"2026-12-06T14:17:30Z","Peter","rec:REC 1, x","approve",""
"2026-12-06T14:17:30Z","Peter","rec:REC-001","approve",""\n`;
  const out = publishDecisions(csv);
  assert.equal(out.rows.length, 1);
  assert.equal(out.dropped, 4);
});

test('revised and apply-review keep only the J-… job id from the note', () => {
  const csv = `${HEAD}"2026-12-11T07:02:00Z","business-strategist","rec:REC-003","revised","J-20261211150200-001; Adam asked: add a baseline"
"2026-12-11T08:00:00Z","Peter","inbox","apply-review","J-20261211160000-002"
"2026-12-11T08:01:00Z","Adam","rec:REC-004","request_changes","J-should-not-appear"\n`;
  const { rows } = publishDecisions(csv);
  assert.deepEqual(rows.map((r) => r.job), ['J-20261211150200-001', 'J-20261211160000-002', null]);
  assert.ok(!JSON.stringify(rows).includes('baseline'));
});

test('an empty file or a header only gives no rows', () => {
  assert.deepEqual(publishDecisions('').rows, []);
  assert.deepEqual(publishDecisions(HEAD).rows, []);
});

test('every reviewer and agent name passes the reviewer pattern', async () => {
  const { REVIEWERS } = await import('./items.mjs');
  const { AGENTS } = await import('./jobs.mjs');
  for (const n of [...REVIEWERS, ...AGENTS]) assert.match(n, REVIEWER_PATTERN);
});

test("today's committed log yields at least 12 rows and drops none", () => {
  const p = decisionsCsvPath();
  if (!existsSync(p)) return; // a checkout without the staging folder
  const out = publishDecisions(readFileSync(p, 'utf8'));
  assert.ok(out.rows.length >= 12, `${out.rows.length} rows`);
  assert.equal(out.dropped, 0);
});
