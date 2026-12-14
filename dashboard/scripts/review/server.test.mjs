// node --test scripts/review : the review server in a sandbox (ETL_* point every folder away from the real data,
// and a stand-in script replaces hermes, so no agent runs and no real file is touched).
import test from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = mkdtempSync(join(tmpdir(), 'etl-server-'));
const real = new URL('../../public/data/', import.meta.url).pathname;
for (const d of ['staging', 'verified', 'inbox', 'cwd']) mkdirSync(join(dir, d));
cpSync(real, join(dir, 'verified'), { recursive: true });
// The team's real decisions must not matter to the tests: start every reviewable item as an untouched draft.
for (const name of ['verdicts.json', 'outlets.json', 'recommendations.json', 'watch_briefs.json']) {
  const path = join(dir, 'verified', name);
  const rows = JSON.parse(readFileSync(path, 'utf8')).map((r) => {
    for (const k of ['approvals', 'approved_date', 'rejected_reason', 'rejected_by', 'change_request']) delete r[k];
    return { ...r, status: 'draft', ...('approved_by' in r ? { approved_by: null } : {}) };
  });
  writeFileSync(path, `${JSON.stringify(rows, null, 2)}\n`);
}
Object.assign(process.env, { REQUIRED_APPROVALS: '2', ETL_STAGING: join(dir, 'staging'), ETL_VERIFIED: join(dir, 'verified'), ETL_INBOX: join(dir, 'inbox') });

const fake = join(dir, 'fake-hermes.sh'); // copies the prompt and its own folder aside, then prints the canned reply
writeFileSync(fake, '#!/bin/sh\ncp "$7" "$FAKE_PROMPT"\npwd > "$FAKE_CWD"\ncat "$FAKE_REPLY"\n');
chmodSync(fake, 0o755);
Object.assign(process.env, { FAKE_PROMPT: join(dir, 'prompt.txt'), FAKE_CWD: join(dir, 'cwd.txt'), FAKE_REPLY: join(dir, 'reply.txt') });

const { startReviewServer } = await import('./server.mjs');
const { hideRejected } = await import('../../src/lib/visibility.js');
const PIN = 'test-pin-1234';
const srv = await startReviewServer({ pin: PIN, port: 0, staging: join(dir, 'staging'), verified: join(dir, 'verified'), runnerOptions: { hermes: fake, cwd: join(dir, 'cwd') } });
const base = `http://127.0.0.1:${srv.port}`;
test.after(() => srv.close());

const post = (path, body, pin = PIN) => fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(pin ? { 'x-review-pin': pin } : {}) }, body: JSON.stringify(body) });
const decide = (reviewer, id, action, note) => post('/api/decide', { reviewer, id, action, note });
const recs = () => JSON.parse(readFileSync(join(dir, 'verified/recommendations.json'), 'utf8'));
const rec = (id) => recs().find((r) => r.rec_id === id);
const wait = async (id) => { for (let i = 0; i < 100; i++) { const { jobs } = await (await fetch(`${base}/api/jobs`)).json(); const j = jobs.find((x) => x.id === id); if (j.status !== 'queued' && j.status !== 'running') return j; await new Promise((r) => setTimeout(r, 50)); } throw new Error('job did not finish'); };

test('the server listens on 127.0.0.1 only and refuses a foreign Host header', async () => {
  assert.equal(srv.server.address().address, '127.0.0.1');
  const res = await new Promise((resolve) => {
    import('node:http').then(({ request }) => request({ host: '127.0.0.1', port: srv.port, path: '/api/status', headers: { host: 'evil.example' } }, resolve).end());
  });
  assert.equal(res.statusCode, 403);
});

test('a write without the PIN, or with a wrong one, is refused and changes nothing', async () => {
  const before = readFileSync(join(dir, 'verified/recommendations.json'), 'utf8');
  for (const pin of [null, 'nope']) {
    assert.equal((await post('/api/decide', { reviewer: 'Peter', id: 'rec:REC-003', action: 'approve' }, pin)).status, 401);
    assert.equal((await post('/api/runs', { reviewer: 'Peter', agent: 'research-synthesist' }, pin)).status, 401);
    assert.equal((await post('/api/jobs/J-1/run', {}, pin)).status, 401);
  }
  assert.equal(readFileSync(join(dir, 'verified/recommendations.json'), 'utf8'), before);
});

test('two-member rule: one approval stays draft, the same name twice is refused, a second name approves', async () => {
  assert.equal((await decide('Peter', 'rec:REC-003', 'approve')).status, 200);
  assert.equal(rec('REC-003').status, 'draft');
  assert.deepEqual(rec('REC-003').approvals, ['Peter']);
  const again = await decide('Peter', 'rec:REC-003', 'approve');
  assert.equal(again.status, 409);
  assert.equal(rec('REC-003').status, 'draft');
  assert.equal((await decide('Helena', 'rec:REC-003', 'approve')).status, 200);
  assert.equal(rec('REC-003').status, 'approved');
  assert.equal(rec('REC-003').approved_by, 'Peter, Helena');
  assert.match(rec('REC-003').approved_date, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal((await decide('Adam', 'rec:REC-003', 'approve')).status, 409); // already approved
  assert.equal((await decide('Mallory', 'rec:REC-005', 'approve')).status, 403); // not a reviewer
  const manifest = JSON.parse(readFileSync(join(dir, 'verified/manifest.json'), 'utf8'));
  assert.equal(manifest.files.find((f) => f.name === 'recommendations.json').rows, recs().length); // manifest rebuilt
});

test('reject needs a reason and hides the item in Summary mode only', async () => {
  assert.equal((await decide('Calista', 'rec:REC-005', 'reject', '  ')).status, 400);
  assert.equal(rec('REC-005').status, 'draft');
  assert.equal((await decide('Calista', 'rec:REC-005', 'reject', 'Not supported by two sources')).status, 200);
  const r = rec('REC-005');
  assert.equal(r.status, 'rejected');
  assert.equal(r.rejected_reason, 'Not supported by two sources');
  const data = { recommendations: recs() };
  assert.ok(!hideRejected(data).recommendations.some((c) => c.rec_id === 'REC-005')); // Summary
  assert.ok(data.recommendations.some((c) => c.rec_id === 'REC-005')); // Detail reads the data as it is
});

test('request changes needs a note, keeps the draft, clears sign-offs and queues a job for the right agent', async () => {
  assert.equal((await decide('Peter', 'rec:REC-008', 'approve')).status, 200);
  assert.equal((await decide('Adam', 'rec:REC-008', 'request_changes', '')).status, 400);
  const res = await decide('Adam', 'rec:REC-008', 'request_changes', 'Name the likely rival response');
  const { job } = await res.json();
  assert.equal(job.agent, 'business-strategist');
  assert.equal(job.item, 'rec:REC-008');
  assert.equal(job.note, 'Name the likely rival response');
  assert.equal(job.status, 'queued');
  assert.equal(rec('REC-008').status, 'draft');
  assert.deepEqual(rec('REC-008').approvals, []);

  const v = await (await decide('Adam', 'verdict:Meta:2026-12-06', 'request_changes', 'Re-check cooperation')).json();
  assert.equal(v.job.agent, 'research-synthesist');
  const o = await (await decide('Adam', 'outlet:TVBS:2026-12-06', 'request_changes', 'Re-check market commonality')).json();
  assert.equal(o.job.agent, 'research-synthesist');
});

test('running a job: hermes runs outside the project, the item comes back a draft with no sign-offs, and only it changes', async () => {
  const { jobs } = await (await fetch(`${base}/api/jobs`)).json();
  const job = jobs.find((j) => j.item === 'rec:REC-008');
  await decide('Peter', 'rec:REC-008', 'approve'); // one sign-off that the revision must clear
  const others = JSON.stringify(recs().filter((r) => r.rec_id !== 'REC-008'));
  const revised = { ...rec('REC-008'), action_en: 'Watch SETN video moves and name the likely rival response.', rec_id: 'REC-999' };
  writeFileSync(process.env.FAKE_REPLY, `Here is the revision:\n${JSON.stringify(revised)}\n`);
  assert.equal((await post(`/api/jobs/${job.id}/run`, {})).status, 200);
  const done = await wait(job.id);
  assert.equal(done.status, 'done', done.message);
  assert.deepEqual(done.changed, ['rec:REC-008']);
  const r = rec('REC-008');
  assert.equal(r.action_en, 'Watch SETN video moves and name the likely rival response.');
  assert.equal(r.rec_id, 'REC-008'); // ids are never the agent's to change
  assert.equal(r.status, 'draft');
  assert.deepEqual(r.approvals, []);
  assert.equal(r.change_request, undefined);
  assert.equal(JSON.stringify(recs().filter((c) => c.rec_id !== 'REC-008')), others);
  assert.match(readFileSync(process.env.FAKE_PROMPT, 'utf8'), /only this item: rec:REC-008/);
  const log = readFileSync(join(dir, 'staging/decisions_log.csv'), 'utf8').trim().split('\n');
  assert.match(log.at(-1), /business-strategist.*rec:REC-008.*revised/); // the revision is in the decision log
  assert.equal(readFileSync(process.env.FAKE_CWD, 'utf8').trim(), realpathSync(join(dir, 'cwd'))); // hermes ran in its own folder, not in the project
});

test('an agent answer that breaks the rules (unknown evidence id) is refused and nothing is written', async () => {
  const { jobs } = await (await fetch(`${base}/api/jobs`)).json();
  const job = jobs.find((j) => j.item === 'verdict:Meta:2026-12-06');
  const before = readFileSync(join(dir, 'verified/verdicts.json'), 'utf8');
  const v = JSON.parse(before).find((x) => x.platform === 'Meta');
  writeFileSync(process.env.FAKE_REPLY, JSON.stringify({ ...v, evidence_ids: ['EV-29990101-001'] }));
  await post(`/api/jobs/${job.id}/run`, {});
  const done = await wait(job.id);
  assert.equal(done.status, 'failed');
  assert.match(done.message, /Unknown evidence ids/);
  assert.equal(readFileSync(join(dir, 'verified/verdicts.json'), 'utf8'), before);
});

test('Inbox: saving Keep/Drop writes only the reviewer columns, refuses bad values, and only Peter may apply', async () => {
  const header = 'kind,id,date,who,what,detail,source_name,source_url,source_tier,ok,note,fix_actor,fix_signal,fix_relevance,fix_responds_to\n';
  const rowsCsv = 'event,EV-20261201-009,2026-12-01,Google,A move,x · y · z,Blog,https://example.test/a,2,,,,,,\nevent,EV-20261202-009,2026-12-02,Meta,Another,x · y · z,Blog,https://example.test/b,2,,,,,,\n';
  const path = join(dir, 'staging/review.csv');
  writeFileSync(path, header + rowsCsv);
  const body = (rows) => ({ rows });
  assert.equal((await post('/api/inbox/save', body([{ kind: 'event', id: 'EV-20261201-009', ok: 'maybe' }]))).status, 400);
  assert.equal((await post('/api/inbox/save', body([{ kind: 'event', id: 'EV-29990101-009', ok: 'y' }]))).status, 404);
  assert.equal((await post('/api/inbox/save', body([{ kind: 'event', id: 'EV-20261201-009', ok: 'y', note: 'fine', fix_signal: 'competition', what: 'ignored' }]), null)).status, 401);
  assert.equal((await post('/api/inbox/save', body([{ kind: 'event', id: 'EV-20261201-009', ok: 'y', note: 'fine', fix_signal: 'competition', what: 'ignored' }]))).status, 200);
  const shown = (await (await fetch(`${base}/api/inbox`)).json()).rows;
  assert.deepEqual([shown[0].ok, shown[0].note, shown[0].fix_signal, shown[0].what], ['y', 'fine', 'competition', 'A move']); // "what" is not the reviewer's to change
  assert.equal(shown[1].ok, '');
  assert.equal((await post('/api/scripts', { script: 'apply-review', reviewer: 'Adam' })).status, 403);
  assert.equal((await post('/api/scripts', { script: 'rm -rf', reviewer: 'Peter' })).status, 400);
  const res = await post('/api/scripts', { script: 'review', reviewer: 'Adam' }); // builds the list from staged events: runs npm in the sandbox
  assert.equal(res.status, 200);
  const done = await wait((await res.json()).job.id);
  assert.equal(done.status, 'done', done.message);
});

test('REQUIRED_APPROVALS=1: one member approves, a second can still sign, a third is refused; a bad value stops the server', async () => {
  const status = async () => (await (await fetch(`${base}/api/status`)).json()).required;
  assert.equal(await status(), 2); // the default
  process.env.REQUIRED_APPROVALS = '1';
  try {
    assert.equal(await status(), 1);
    assert.equal((await decide('Peter', 'rec:REC-006', 'approve')).status, 200);
    assert.deepEqual([rec('REC-006').status, rec('REC-006').approved_by], ['approved', 'Peter']); // one reviewer is enough tonight
    const date = rec('REC-006').approved_date;
    assert.equal((await decide('Peter', 'rec:REC-006', 'approve')).status, 409); // not twice
    assert.equal((await decide('Helena', 'rec:REC-006', 'approve')).status, 200); // the pending second review
    assert.deepEqual([rec('REC-006').approved_by, rec('REC-006').approved_date], ['Peter, Helena', date]);
    assert.equal((await decide('Adam', 'rec:REC-006', 'approve')).status, 409); // two members is the most it takes
    process.env.REQUIRED_APPROVALS = '3';
    assert.throws(() => startReviewServer({ pin: PIN, staging: join(dir, 'staging'), verified: join(dir, 'verified') }), /REQUIRED_APPROVALS must be 1 or 2/);
  } finally { process.env.REQUIRED_APPROVALS = '2'; }
});

test('the Harbor headline in manifest.json is the latest brief\'s, once that brief is approved, and follows every decision', async () => {
  const { headlineFromBriefs } = await import('./lib.mjs');
  const brief = (week, status, extra = {}) => ({ week, status, headline_en: `${week} en`, headline_zh: `${week} zh`, approved_by: status === 'approved' ? 'Peter' : null, ...extra });
  const none = { headline_en: null, headline_zh: null, headline_status: 'draft', headline_approved_by: null };
  const T = '2026-12-02'; // a Wednesday of 2026-W49: the last full week is 2026-W48
  assert.deepEqual(headlineFromBriefs([], T), none);
  assert.deepEqual(headlineFromBriefs([brief('2026-W47', 'approved'), brief('2026-W48', 'draft')], T), none); // the latest is not approved yet
  assert.deepEqual(headlineFromBriefs([brief('2026-W48', 'approved'), brief('2026-W47', 'draft')], T), { headline_en: '2026-W48 en', headline_zh: '2026-W48 zh', headline_status: 'approved', headline_approved_by: 'Peter' });
  assert.equal(headlineFromBriefs([brief('2026-W47', 'approved'), brief('2026-W48', 'rejected')], '2026-11-25').headline_en, '2026-W47 en'); // a rejected brief is skipped, as in Summary
  assert.deepEqual(headlineFromBriefs([brief('2026-W48', 'approved', { headline_en: null })], T), none); // no sentence, nothing to publish

  assert.deepEqual(headlineFromBriefs([brief('2026-W48', 'approved')], '2026-12-14'), none); // two weeks on, W48's headline is stale
  const { headlineWeekDue } = await import('../../src/lib/reviewRules.js');
  assert.equal(headlineWeekDue('2026-12-14'), '2026-W50'); assert.equal(headlineWeekDue('2026-12-20'), '2026-W50'); assert.equal(headlineWeekDue('2027-01-04'), '2026-W53');

  const manifest = () => JSON.parse(readFileSync(join(dir, 'verified/manifest.json'), 'utf8'));
  // The sample's newest brief moves to the week that is due today, so its approval publishes the headline.
  const due = headlineWeekDue();
  // The copy is the real published data, which may already hold a brief for that week: drop it so there is one.
  const all = JSON.parse(readFileSync(join(dir, 'verified/watch_briefs.json'), 'utf8')).filter((b) => b.week === '2026-W48' || b.week < '2026-W48');
  const week = all.find((b) => b.week === '2026-W48');
  week.week = due;
  writeFileSync(join(dir, 'verified/watch_briefs.json'), `${JSON.stringify(all, null, 2)}\n`);
  assert.equal((await decide('Peter', `brief:${due}`, 'approve')).status, 200);
  assert.deepEqual([manifest().headline_status, manifest().headline_en], ['draft', null]); // one of two: still awaiting
  assert.equal((await decide('Helena', `brief:${due}`, 'approve')).status, 200);
  assert.deepEqual(
    [manifest().headline_en, manifest().headline_zh, manifest().headline_status, manifest().headline_approved_by],
    [week.headline_en, week.headline_zh, 'approved', 'Peter, Helena'],
  );
  assert.equal((await decide('Adam', `brief:${due}`, 'request_changes', 'Lead with the response, not the number.')).status, 200);
  assert.deepEqual([manifest().headline_status, manifest().headline_en], ['draft', null]); // sent back: awaiting again
});

test('POST /api/session checks the PIN and the reviewer, and writes nothing', async () => {
  const files = ['verified/recommendations.json', 'verified/verdicts.json', 'verified/outlets.json', 'verified/watch_briefs.json', 'staging/decisions_log.csv'];
  const before = files.map((f) => readFileSync(join(dir, f), 'utf8'));
  const ok = await post('/api/session', { reviewer: 'Adam' });
  assert.equal(ok.status, 200);
  assert.deepEqual(await ok.json(), { ok: true, reviewer: 'Adam' });
  const wrong = await post('/api/session', { reviewer: 'Adam' }, 'nope');
  assert.equal(wrong.status, 401);
  assert.equal((await wrong.json()).code, 'pin_wrong');
  const stranger = await post('/api/session', { reviewer: 'Mallory' });
  assert.equal(stranger.status, 403);
  assert.equal((await stranger.json()).code, 'not_reviewer');
  assert.deepEqual(files.map((f) => readFileSync(join(dir, f), 'utf8')), before);
});

test('refusals carry an error code the room can translate', async () => {
  assert.equal((await decide('Peter', 'rec:REC-002', 'approve')).status, 200);
  const twice = await decide('Peter', 'rec:REC-002', 'approve');
  assert.equal(twice.status, 409);
  assert.equal((await twice.json()).code, 'already_signed');
  const rejected = await decide('Adam', 'rec:REC-005', 'approve'); // REC-005 was rejected above
  assert.equal(rejected.status, 409);
  assert.equal((await rejected.json()).code, 'rejected_needs_changes');
  const noReason = await decide('Adam', 'rec:REC-002', 'reject', '');
  assert.equal(noReason.status, 400);
  assert.equal((await noReason.json()).code, 'reason_required');
  assert.equal((await (await decide('Adam', 'rec:NOPE', 'approve')).json()).code, 'item_missing');
  assert.equal((await (await fetch(`${base}/api/nothing`)).json()).code, 'not_found');
});

test('a revision job records which fields it changed, per item', async () => {
  const res = await decide('Adam', 'rec:REC-004', 'request_changes', 'Tighten the action and the rationale');
  const { job } = await res.json();
  assert.deepEqual(job.fields, {});
  const revised = { ...rec('REC-004'), action_en: 'Revised action sentence for REC-004.', rationale_en: 'Revised rationale for REC-004.' };
  writeFileSync(process.env.FAKE_REPLY, JSON.stringify(revised));
  assert.equal((await post(`/api/jobs/${job.id}/run`, {})).status, 200);
  const done = await wait(job.id);
  assert.equal(done.status, 'done', done.message);
  assert.deepEqual(done.fields, { 'rec:REC-004': ['action_en', 'rationale_en'] });
  const saved = JSON.parse(readFileSync(join(dir, 'staging/jobs.json'), 'utf8')).find((j) => j.id === job.id);
  assert.deepEqual(saved.fields, { 'rec:REC-004': ['action_en', 'rationale_en'] }); // persisted in jobs.json
});

test('a Claude Pro limit message stops the job and every run after it', async () => {
  const { jobs } = await (await fetch(`${base}/api/jobs`)).json();
  const job = jobs.find((j) => j.item === 'outlet:TVBS:2026-12-06');
  writeFileSync(process.env.FAKE_REPLY, 'Error: Claude usage limit reached. Try again later.');
  await post(`/api/jobs/${job.id}/run`, {});
  const done = await wait(job.id);
  assert.equal(done.status, 'stopped_limit');
  const next = await post('/api/runs', { reviewer: 'Peter', agent: 'business-strategist' });
  assert.equal(next.status, 409);
});

test('every logged decision rewrites the notes-free public history', async () => {
  assert.equal((await decide('Calista', 'brief:2026-W47', 'request_changes', 'private note text')).status, 200);
  const pub = readFileSync(join(dir, 'verified/decisions.json'), 'utf8');
  const last = JSON.parse(pub).rows.at(-1);
  assert.deepEqual([last.reviewer, last.item, last.decision], ['Calista', 'brief:2026-W47', 'request_changes']);
  assert.ok(!pub.includes('private note text') && !pub.includes('"note"'));
});
