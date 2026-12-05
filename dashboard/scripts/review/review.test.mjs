// node --test scripts/review : the review flow in a sandbox (ETL_* point every folder away from the real data).
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Papa from 'papaparse';
import { EVENT_COLUMNS, FIGURE_COLUMNS } from '../collect/config.mjs';

const here = (f) => new URL(f, import.meta.url).pathname;
const csv = (cols, rows) => `${Papa.unparse({ fields: cols, data: rows.map((r) => cols.map((c) => r[c] ?? '')) }, { newline: '\n' })}\n`;
const read = (p) => Papa.parse(readFileSync(p, 'utf8').trim(), { header: true, skipEmptyLines: true }).data;

const ev = (id, date, over = {}) => ({
  event_id: id, event_date: date, actor: 'Google', target: '', action_type: 'new_product_service', signal: 'neutral', relevance: 'low', responds_to: '',
  summary_zh: '摘要', summary_en: `Summary ${id}`, source_name: 'Blog', source_url: `https://example.test/${id}`, source_tier: '2', ...over,
});

function sandbox(events, figures = []) {
  const dir = mkdtempSync(join(tmpdir(), 'etl-review-'));
  const env = { ...process.env, ETL_STAGING: join(dir, 'staging'), ETL_VERIFIED: join(dir, 'verified'), ETL_INBOX: join(dir, 'inbox') };
  for (const d of ['staging', 'verified', 'inbox']) mkdirSync(join(dir, d));
  writeFileSync(join(dir, 'staging/events.csv'), csv(EVENT_COLUMNS, events));
  writeFileSync(join(dir, 'staging/figures.csv'), csv(FIGURE_COLUMNS, figures));
  const run = (script) => spawnSync('node', [here(script)], { env, encoding: 'utf8' });
  return { dir, run, review: () => join(dir, 'staging/review.csv'), verified: (f) => join(dir, 'verified', f) };
}
const setReview = (path, edits) => {
  const rows = read(path).map((r) => ({ ...r, ...(edits[r.id] ?? {}) }));
  writeFileSync(path, Papa.unparse({ fields: Object.keys(rows[0]), data: rows.map((r) => Object.values(r)) }, { newline: '\n' }) + '\n');
};

test('rebuilding review.csv keeps ok, note and fix_ values and adds only the new rows', () => {
  const sb = sandbox([ev('EV-20261001-001', '2026-10-01'), ev('EV-20261002-001', '2026-10-02')]);
  sb.run('./build-review.mjs');
  setReview(sb.review(), { 'EV-20261001-001': { ok: 'yes', note: 'good', fix_signal: 'competition' }, 'EV-20261002-001': { ok: 'no', note: 'off topic' } });
  writeFileSync(join(sb.dir, 'staging/events.csv'), csv(EVENT_COLUMNS, [ev('EV-20261001-001', '2026-10-01'), ev('EV-20261002-001', '2026-10-02'), ev('EV-20261003-001', '2026-10-03')]));
  sb.run('./build-review.mjs');
  const rows = Object.fromEntries(read(sb.review()).map((r) => [r.id, r]));
  assert.equal(Object.keys(rows).length, 3);
  assert.deepEqual([rows['EV-20261001-001'].ok, rows['EV-20261001-001'].note, rows['EV-20261001-001'].fix_signal], ['yes', 'good', 'competition']);
  assert.deepEqual([rows['EV-20261002-001'].ok, rows['EV-20261002-001'].note], ['no', 'off topic']);
  assert.deepEqual([rows['EV-20261003-001'].ok, rows['EV-20261003-001'].note, rows['EV-20261003-001'].fix_actor], ['', '', '']);
});

test('apply-review uses fix_ values, signs Peter, and accepts yes/no', () => {
  const sb = sandbox([ev('EV-20261001-001', '2026-10-01'), ev('EV-20261002-001', '2026-10-02')]);
  sb.run('./build-review.mjs');
  setReview(sb.review(), { 'EV-20261001-001': { ok: 'Yes', fix_actor: 'youtube', fix_signal: 'competition', fix_relevance: 'moderate' }, 'EV-20261002-001': { ok: 'no', note: 'not about news or publishers' } });
  const out = sb.run('./apply-review.mjs');
  assert.equal(out.status, 0, out.stderr);
  const [e] = JSON.parse(readFileSync(sb.verified('events.json'), 'utf8'));
  assert.deepEqual([e.event_id, e.actor, e.signal, e.relevance, e.checked_by], ['EV-20261001-001', 'YouTube', 'competition', 'moderate', 'Peter']);
  const log = read(join(sb.dir, 'staging/review_log.csv'));
  assert.deepEqual(log.map((r) => r.decision), ['y', 'n']);
  assert.match(log[0].changes, /actor: Google -> YouTube/);
});

test('apply-review stops, writing nothing, on a bad ok or a bad fix_ value', () => {
  for (const bad of [{ ok: 'maybe' }, { ok: 'y', fix_signal: 'angry' }, { ok: 'y', fix_actor: 'Bing' }, { ok: 'y', fix_relevance: 'huge' }]) {
    const sb = sandbox([ev('EV-20261001-001', '2026-10-01')]);
    sb.run('./build-review.mjs');
    setReview(sb.review(), { 'EV-20261001-001': bad });
    const out = sb.run('./apply-review.mjs');
    assert.equal(out.status, 1, JSON.stringify(bad));
    assert.match(out.stderr, /ok column|not one of/);
    assert.equal(read(join(sb.dir, 'staging/events.csv')).length, 1);
  }
});

test('fix_responds_to links an event to an earlier one in the same run and sets lag_days', () => {
  const sb = sandbox([ev('EV-20261023-001', '2026-10-23'), ev('EV-20261119-004', '2026-11-19')]);
  sb.run('./build-review.mjs');
  setReview(sb.review(), { 'EV-20261023-001': { ok: 'y' }, 'EV-20261119-004': { ok: 'y', fix_responds_to: 'EV-20261023-001' } });
  const out = sb.run('./apply-review.mjs');
  assert.equal(out.status, 0, out.stderr);
  const rows = Object.fromEntries(JSON.parse(readFileSync(sb.verified('events.json'), 'utf8')).map((e) => [e.event_id, e]));
  assert.deepEqual([rows['EV-20261119-004'].responds_to, rows['EV-20261119-004'].lag_days, rows['EV-20261119-004'].checked_by], ['EV-20261023-001', 27, 'Peter']);
});

test('fix_responds_to to an event that is not approved stops the run', () => {
  const sb = sandbox([ev('EV-20261023-001', '2026-10-23'), ev('EV-20261119-004', '2026-11-19')]);
  sb.run('./build-review.mjs');
  setReview(sb.review(), { 'EV-20261023-001': { ok: 'n' }, 'EV-20261119-004': { ok: 'y', fix_responds_to: 'EV-20261023-001' } });
  const out = sb.run('./apply-review.mjs');
  assert.equal(out.status, 1);
  assert.match(out.stderr, /not verified yet/);
});
