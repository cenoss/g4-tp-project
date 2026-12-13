// node --test scripts/review : change requests made on the review API (a pulled snapshot) become Run-now jobs on the Mac.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = mkdtempSync(join(tmpdir(), 'etl-pickup-'));
for (const d of ['staging', 'verified', 'inbox', 'cwd']) mkdirSync(join(dir, d));
cpSync(new URL('../../public/data/', import.meta.url).pathname, join(dir, 'verified'), { recursive: true });
const recsPath = join(dir, 'verified', 'recommendations.json');
const recs = JSON.parse(readFileSync(recsPath, 'utf8')).map((r) => { delete r.change_request; return r; });
recs[0].change_request = { by: 'Professor', note: 'Cite the source for the second claim.' };
recs[0].status = 'draft';
writeFileSync(recsPath, `${JSON.stringify(recs, null, 2)}\n`);
for (const name of ['verdicts.json', 'outlets.json', 'watch_briefs.json']) {
  const p = join(dir, 'verified', name);
  writeFileSync(p, `${JSON.stringify(JSON.parse(readFileSync(p, 'utf8')).map((r) => { delete r.change_request; return r; }), null, 2)}\n`);
}
Object.assign(process.env, { REQUIRED_APPROVALS: '2', ETL_STAGING: join(dir, 'staging'), ETL_VERIFIED: join(dir, 'verified'), ETL_INBOX: join(dir, 'inbox') });

const { startReviewServer } = await import('./server.mjs');
const start = () => startReviewServer({ pin: 'p', port: 0, staging: join(dir, 'staging'), verified: join(dir, 'verified'), runnerOptions: { hermes: '/bin/false', cwd: join(dir, 'cwd') } });

test('a live change request is queued once for Run now, and not again on restart', async () => {
  const first = await start();
  const jobs = (await (await fetch(`http://127.0.0.1:${first.port}/api/jobs`)).json()).jobs;
  await first.close();
  const mine = jobs.filter((j) => j.item === `rec:${recs[0].rec_id}`);
  assert.equal(mine.length, 1);
  assert.deepEqual([mine[0].type, mine[0].status, mine[0].requested_by, mine[0].note], ['revise', 'queued', 'Professor', 'Cite the source for the second claim.']);
  const second = await start();
  const again = (await (await fetch(`http://127.0.0.1:${second.port}/api/jobs`)).json()).jobs.filter((j) => j.item === `rec:${recs[0].rec_id}`);
  await second.close();
  assert.equal(again.length, 1);
});
