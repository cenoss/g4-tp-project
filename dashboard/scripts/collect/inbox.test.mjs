// node --test scripts/collect : load-inbox in a sandbox. A reload must not stage a row twice.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Papa from 'papaparse';

const COLS = ['event_id', 'event_date', 'actor', 'target', 'action_type', 'signal', 'relevance', 'responds_to', 'summary_zh', 'summary_en', 'source_name', 'source_url', 'source_tier', 'checked_by', 'checked_date', 'submitted_by'];
const row = (over) => ({ event_date: '2026-10-06', actor: 'Google', target: 'market', action_type: 'alliance_partnership', summary_en: 'Google launches a news lab.', source_name: 'Press', source_url: 'https://example.test/a', source_tier: '2', submitted_by: 'Peter', ...over });
const write = (path, rows) => writeFileSync(path, `${Papa.unparse({ fields: COLS, data: rows.map((r) => COLS.map((c) => r[c] ?? '')) }, { newline: '\n' })}\n`);

test('load-inbox skips a manual row already staged, reports it, and stages new rows', () => {
  const dir = mkdtempSync(join(tmpdir(), 'etl-inbox-'));
  for (const d of ['inbox', 'staging', 'verified']) mkdirSync(join(dir, d));
  const env = { ...process.env, ETL_INBOX: join(dir, 'inbox'), ETL_STAGING: join(dir, 'staging'), ETL_VERIFIED: join(dir, 'verified') };
  const load = () => spawnSync('node', [new URL('./inbox.mjs', import.meta.url).pathname], { env, encoding: 'utf8' });
  const staged = () => Papa.parse(readFileSync(join(dir, 'staging/events.csv'), 'utf8').trim(), { header: true }).data;

  write(join(dir, 'inbox/manual_records.csv'), [row()]);
  assert.equal(load().status, 0);
  assert.equal(staged().length, 1);

  // The file now holds the old row again, a new one, a second event from the same page, and a row with a bad date.
  write(join(dir, 'inbox/manual_records.csv'), [row(), row({ source_url: 'https://example.test/b', actor: 'Meta' }), row({ source_url: 'https://example.test/c', event_date: '2020-01-01' }), row({ action_type: 'ai_technology' })]);
  const out = load();
  assert.equal(out.status, 0, out.stderr);
  assert.equal(staged().length, 3); // the new row, and a second event from the same page (other action type)
  assert.match(out.stdout, /already staged: 1/);
  assert.match(out.stdout, /Rejected rows: 1/);
});
