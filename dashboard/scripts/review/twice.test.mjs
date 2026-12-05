// Two passes over the same data: apply-review, then the same manual rows reloaded with one new row, then review and apply again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Papa from 'papaparse';

const COLS = ['event_id', 'event_date', 'actor', 'target', 'action_type', 'signal', 'relevance', 'responds_to', 'summary_zh', 'summary_en', 'source_name', 'source_url', 'source_tier', 'checked_by', 'checked_date', 'submitted_by'];
// Fully tagged manual rows, so review.csv takes them without the Evidence Analyst.
const row = (n, over = {}) => ({ event_date: '2026-10-06', actor: 'Google', target: 'market', action_type: 'alliance_partnership', signal: 'cooperation', relevance: 'high', summary_zh: '摘要', summary_en: `Record ${n}`, source_name: 'Press', source_url: `https://example.test/${n}`, source_tier: '2', submitted_by: 'Peter', ...over });
const write = (path, rows) => writeFileSync(path, `${Papa.unparse({ fields: COLS, data: rows.map((r) => COLS.map((c) => r[c] ?? '')) }, { newline: '\n' })}\n`);
const read = (p) => Papa.parse(readFileSync(p, 'utf8').trim(), { header: true, skipEmptyLines: true }).data;

test('a second pass stages only the new row, leaves verified rows alone and never reuses an event id', () => {
  const dir = mkdtempSync(join(tmpdir(), 'etl-twice-'));
  for (const d of ['inbox', 'staging', 'verified']) mkdirSync(join(dir, d));
  const env = { ...process.env, ETL_INBOX: join(dir, 'inbox'), ETL_STAGING: join(dir, 'staging'), ETL_VERIFIED: join(dir, 'verified') };
  const script = (name) => spawnSync('node', [new URL(`../${name}`, import.meta.url).pathname], { env, encoding: 'utf8' });
  const manual = join(dir, 'inbox/manual_records.csv');
  const review = join(dir, 'staging/review.csv');
  const decide = (edits) => {
    const rows = read(review).map((r) => ({ ...r, ...(edits(r) ?? {}) }));
    writeFileSync(review, `${Papa.unparse({ fields: Object.keys(rows[0]), data: rows.map((r) => Object.values(r)) }, { newline: '\n' })}\n`);
  };
  const verified = () => JSON.parse(readFileSync(join(dir, 'verified/events.json'), 'utf8'));

  // Pass 1: A is approved with its actor fixed, B is dropped.
  write(manual, [row('a'), row('b')]);
  assert.equal(script('collect/inbox.mjs').status, 0);
  assert.equal(script('review/build-review.mjs').status, 0);
  decide((r) => (r.what === 'Record a' ? { ok: 'yes', fix_actor: 'YouTube' } : { ok: 'no', note: 'not about news or publishers' }));
  const first = script('review/apply-review.mjs');
  assert.equal(first.status, 0, first.stderr);
  const afterPass1 = readFileSync(join(dir, 'verified/events.json'), 'utf8');
  const usedIds = new Set([...read(join(dir, 'staging/review_log.csv')).map((r) => r.id)]);
  assert.equal(usedIds.size, 2);
  const log = read(join(dir, 'staging/review_log.csv'));
  assert.deepEqual(log.map((r) => [r.decision, r.event_date, r.actor, r.action_type]), [['y', '2026-10-06', 'Google', 'alliance_partnership'], ['n', '2026-10-06', 'Google', 'alliance_partnership']]);

  // Pass 2: the same rows come back with one new row of the same date.
  write(manual, [row('a'), row('b'), row('c')]);
  const load = script('collect/inbox.mjs');
  assert.equal(load.status, 0, load.stderr);
  assert.match(load.stdout, /already verified: 1/);
  assert.match(load.stdout, /already rejected in review: 1/);
  const staged = read(join(dir, 'staging/events.csv'));
  assert.deepEqual(staged.map((e) => e.summary_en), ['Record c']);
  assert.ok(!usedIds.has(staged[0].event_id), 'event id reused');

  assert.equal(script('review/build-review.mjs').status, 0);
  assert.deepEqual(read(review).map((r) => r.what), ['Record c']);
  decide(() => ({ ok: 'yes' }));
  const second = script('review/apply-review.mjs');
  assert.equal(second.status, 0, second.stderr);
  const events = verified();
  assert.equal(events.length, 2);
  assert.equal(new Set(events.map((e) => e.event_id)).size, 2);
  // The row verified in pass 1 is exactly as it was.
  assert.deepEqual(events.find((e) => e.summary_en === 'Record a'), JSON.parse(afterPass1)[0]);
  assert.equal(events.find((e) => e.summary_en === 'Record a').actor, 'YouTube');
});
