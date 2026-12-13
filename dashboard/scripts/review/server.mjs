// npm run review-mode: the local review server. Plain Node, 127.0.0.1 only. Every write needs the team PIN
// (REVIEW_PIN in dashboard/.env, never printed). The site reaches it through the dev server's /review-api proxy,
// so the built, published site never calls it.
import { createHash, timingSafeEqual } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PATHS } from '../collect/config.mjs';
import { KINDS, REVIEWERS, ReviewError, approvalsNeeded, decide, itemId, readJson } from './items.mjs';
import { createRunner } from './jobs.mjs';
import { readInbox, saveInbox } from './inbox.mjs';
import { decisionsJson } from './decisions.mjs';

export const HOST = '127.0.0.1';
const DECISIONS = ['approve', 'reject', 'request_changes'];
const LOG_COLUMNS = 'time,reviewer,item_id,decision,note\n';
const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

const digest = (s) => createHash('sha256').update(String(s)).digest();
const pinOk = (given, pin) => !!pin && !!given && timingSafeEqual(digest(given), digest(pin));

/** Starts the server. `pin` is required; `runnerOptions` lets tests swap hermes for a stand-in. */
export function startReviewServer({ pin, port = 0, staging = PATHS.staging, verified = PATHS.verified, runnerOptions = {} } = {}) {
  if (!pin) throw new Error('REVIEW_PIN is not set: add it to dashboard/.env');
  approvalsNeeded(); // a bad REQUIRED_APPROVALS stops the server now, not at the first decision
  const logFile = join(staging, 'decisions_log.csv');
  mkdirSync(staging, { recursive: true });
  if (!existsSync(logFile)) writeFileSync(logFile, LOG_COLUMNS);
  // The CSV (with notes) stays local and untracked; the published history is its notes-free copy in public/data,
  // rewritten after every logged decision so committing public/data publishes it.
  const publishLog = () => { mkdirSync(verified, { recursive: true }); writeFileSync(join(verified, 'decisions.json'), decisionsJson(staging, verified)); };
  const logDecision = ({ reviewer, id, action, note }) => {
    appendFileSync(logFile, `${[new Date().toISOString(), reviewer, id, action, note ?? ''].map(csvCell).join(',')}\n`);
    publishLog();
  };
  // An agent's revision is logged beside the reviewers' decisions: who asked, which agent changed what.
  const onFinish = (job) => {
    if (job.status === 'done') for (const id of job.changed) logDecision({ reviewer: job.agent, id, action: 'revised', note: `${job.id}${job.note ? `; ${job.requested_by} asked: ${job.note}` : ''}` });
  };
  const runner = createRunner({ staging, onFinish, ...runnerOptions });
  // Change requests in a pulled API snapshot have no job here yet: queue one per item, so a team
  // member can press Run now on the Mac. Nothing runs by itself.
  for (const [kind, spec] of Object.entries(KINDS)) {
    for (const record of readJson(spec.file) ?? []) {
      const id = itemId(kind, record);
      const open = runner.jobs.some((j) => j.type === 'revise' && j.item === id && (j.status === 'queued' || j.status === 'running'));
      if (record.change_request && record.status !== 'rejected' && !open) runner.addRevision({ id, kind, by: record.change_request.by, note: record.change_request.note });
    }
  }

  const send = (res, status, body) => {
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    res.end(JSON.stringify(body));
  };
  const readBody = (req) => new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (c) => { raw += c; if (raw.length > 1e6) { reject(new ReviewError('Body too large', 413, 'body_too_large')); req.destroy(); } });
    req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { reject(new ReviewError('Body is not JSON', 400, 'bad_request')); } });
  });
  const publicJob = (j) => ({ ...j, log: runner.tail(j.id) });
  const sameHost = (req) => /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host ?? ''); // refuses DNS-rebinding names

  const server = createServer(async (req, res) => {
    try {
      if (!sameHost(req)) throw new ReviewError('Not a local address', 403, 'not_local');
      const url = new URL(req.url, `http://${HOST}`);
      const path = url.pathname;

      if (req.method === 'GET') {
        if (path === '/api/status') return send(res, 200, { ok: true, reviewers: REVIEWERS, required: approvalsNeeded(), running: runner.state.running, halted: runner.state.halted });
        if (path === '/api/inbox') return send(res, 200, readInbox());
        if (path === '/api/jobs') return send(res, 200, { jobs: runner.jobs.slice().reverse().map(publicJob), running: runner.state.running, halted: runner.state.halted });
        throw new ReviewError('Not found', 404, 'not_found');
      }

      // Everything below writes: it needs the PIN, whatever it is.
      if (req.method !== 'POST') throw new ReviewError('Method not allowed', 405, 'method_not_allowed');
      if (!pinOk(req.headers['x-review-pin'], pin)) throw new ReviewError('Wrong or missing PIN', 401, 'pin_wrong');
      const body = await readBody(req);

      // Sign-in check for the control room: the PIN (checked above) and a known reviewer. Writes and logs nothing.
      if (path === '/api/session') {
        if (!REVIEWERS.includes(body.reviewer)) throw new ReviewError(`"${body.reviewer}" is not a reviewer`, 403, 'not_reviewer');
        return send(res, 200, { ok: true, reviewer: body.reviewer });
      }

      if (path === '/api/decide') {
        const { reviewer, id, action, note } = body;
        if (!DECISIONS.includes(action)) throw new ReviewError(`Unknown decision "${action}"`, 400, 'bad_request');
        const result = decide({ reviewer, id, action, note });
        logDecision({ reviewer, id, action, note });
        const job = action === 'request_changes' ? runner.addRevision({ id, kind: result.kind, by: reviewer, note: result.change.note }) : null;
        return send(res, 200, { ok: true, id, record: result.record, job: job && publicJob(job) });
      }
      let m;
      if ((m = /^\/api\/jobs\/([\w-]+)\/run$/.exec(path))) return send(res, 200, { job: publicJob(runner.run(m[1])) });
      if (path === '/api/inbox/save') return send(res, 200, { ok: true, rows: saveInbox(body.rows) });
      if (path === '/api/scripts') { // Collect, Load inbox, build the list, apply the rows marked Keep
        if (!REVIEWERS.includes(body.reviewer)) throw new ReviewError('Pick a reviewer first', 403, 'not_reviewer');
        if (body.script === 'apply-review' && body.reviewer !== 'Peter') throw new ReviewError('Only Peter may apply approved rows', 403, 'only_peter');
        const job = runner.startOrDrop(runner.addScript(body.script, body.reviewer));
        if (body.script === 'apply-review') logDecision({ reviewer: body.reviewer, id: 'inbox', action: 'apply-review', note: job.id });
        return send(res, 200, { job: publicJob(job) });
      }
      if (path === '/api/runs') {
        if (!REVIEWERS.includes(body.reviewer)) throw new ReviewError('Pick a reviewer first', 403, 'not_reviewer');
        const job = runner.addFresh(body.agent, body.reviewer);
        return send(res, 200, { job: publicJob(runner.startOrDrop(job)) });
      }
      throw new ReviewError('Not found', 404, 'not_found');
    } catch (e) {
      if (!(e instanceof ReviewError)) console.error('review server:', e.message);
      const known = e instanceof ReviewError;
      send(res, known ? e.status : 500, { ok: false, error: known ? e.message : 'Server error', code: known ? e.code : 'server_error' });
    }
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, HOST, () => resolve({ server, runner, port: server.address().port, close: () => new Promise((r) => server.close(r)) }));
  });
}

// npm run review-mode
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const pin = process.env.REVIEW_PIN; // from dashboard/.env (loaded by collect/config.mjs); never printed
  const port = Number(process.env.REVIEW_PORT ?? 39217);
  startReviewServer({ pin, port }).then(({ port: p }) => {
    console.log(`Review server on http://${HOST}:${p} (local only). Start the preview in another terminal: npm run dev`);
    console.log('Decisions go to data_staging/decisions_log.csv; agent runs to data_staging/runs/. Press Ctrl+C to stop.');
  }).catch((e) => { console.error(e.message); process.exit(1); });
}
