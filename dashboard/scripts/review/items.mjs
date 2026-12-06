// The review rules (PRD §3.4 H3/H4): what can be reviewed, and what each decision does to an item.
// Pure apart from the file store at the bottom, so the server and the tests share one copy.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { PATHS } from '../collect/config.mjs';
import { rebuildManifest, taipeiToday } from './lib.mjs';

export const REVIEWERS = ['Peter', 'Adam', 'Calista', 'Bella', 'Helena'];
export const FULL_REVIEW = 2; // the two-member rule (PRD §3.4 H4): an item is fully reviewed with two different members

/**
 * How many members must approve before an item counts as approved: REQUIRED_APPROVALS in dashboard/.env, default 2.
 * 1 is for a night when only one member can review; the site then says "second review pending" until a second member signs.
 */
export function approvalsNeeded() {
  const raw = process.env.REQUIRED_APPROVALS?.trim() || String(FULL_REVIEW);
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > FULL_REVIEW) throw new Error(`REQUIRED_APPROVALS must be 1 or ${FULL_REVIEW}, got "${raw}"`);
  return n;
}

// Each reviewable kind: the file it lives in and how one record is named. Ids look like "rec:REC-003".
// The Harbor headline lives in manifest.json, with its review fields prefixed "headline_".
export const KINDS = {
  verdict: { file: 'verdicts.json', key: (r) => `${r.platform}:${r.rated_date}`, agent: 'research-synthesist' },
  outlet: { file: 'outlets.json', key: (r) => `${r.outlet}:${r.rated_date}`, agent: 'research-synthesist' },
  rec: { file: 'recommendations.json', key: (r) => r.rec_id, agent: 'business-strategist' },
  brief: { file: 'watch_briefs.json', key: (r) => r.week, agent: 'business-strategist' },
  headline: { file: 'manifest.json', single: true, prefix: 'headline_', agent: 'business-strategist' },
};

export class ReviewError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

export const dataPath = (name) => join(PATHS.verified, name);
export function readJson(name) {
  const p = dataPath(name);
  return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null;
}
/** Temp file in the same folder, then rename: a reader never sees half a file. */
export function writeJsonAtomic(path, data) {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.${process.pid}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`);
  renameSync(tmp, path);
}

export function parseId(id) {
  const m = /^([a-z]+):(.+)$/.exec(String(id ?? ''));
  if (!m || !KINDS[m[1]]) throw new ReviewError(`Unknown item "${id}"`);
  return { kind: m[1], key: m[2] };
}
export const itemId = (kind, record) => `${kind}:${KINDS[kind].single ? 'manifest' : KINDS[kind].key(record)}`;

// Field names for the review state of a record (prefixed for the headline in the manifest).
const fields = (kind) => {
  const p = KINDS[kind].prefix ?? '';
  return { status: `${p}status`, approvals: `${p}approvals`, by: `${p}approved_by`, date: `${p}approved_date`, rejected: `${p}rejected_reason`, rejectedBy: `${p}rejected_by`, request: `${p}change_request` };
};

/** The review state of one record, as the site and the server read it. */
export function reviewState(kind, record) {
  const f = fields(kind);
  const approvals = record[f.approvals] ?? (record[f.by] ? String(record[f.by]).split(/,\s*/) : []);
  return { status: record[f.status] ?? 'draft', approvals, approved_by: record[f.by] ?? null };
}

/** Clears every sign-off, so two members must approve the item again. */
export function clearApprovals(kind, record) {
  const f = fields(kind);
  record[f.approvals] = [];
  record[f.by] = null;
  delete record[f.date];
  return record;
}

/**
 * Applies one decision to a record in place. Returns { change } for "request_changes", which the caller
 * turns into an agent job. Throws ReviewError for anything the rules refuse.
 */
export function applyDecision(kind, record, { reviewer, action, note }) {
  if (!REVIEWERS.includes(reviewer)) throw new ReviewError(`"${reviewer}" is not a reviewer`, 403);
  const f = fields(kind);
  const { status, approvals } = reviewState(kind, record);
  const text = String(note ?? '').trim();

  if (action === 'approve') {
    if (status === 'approved' && approvals.length >= FULL_REVIEW) throw new ReviewError('Already approved by two members', 409);
    if (status === 'rejected') throw new ReviewError('Rejected: request changes before approving again', 409);
    if (approvals.includes(reviewer)) throw new ReviewError(`${reviewer} has already approved this item; a second, different member must approve`, 409);
    const next = [...approvals, reviewer];
    record[f.approvals] = next;
    if (next.length >= approvalsNeeded()) {
      record[f.status] = 'approved';
      record[f.by] = next.join(', ');
      record[f.date] ??= taipeiToday(); // a second sign-off on an approved item keeps its approval date
    } else {
      record[f.status] = 'draft';
      record[f.by] = null;
    }
    delete record[f.request];
    return {};
  }
  if (action === 'reject') {
    if (!text) throw new ReviewError('A reason is required to reject', 400);
    clearApprovals(kind, record);
    record[f.status] = 'rejected';
    record[f.rejected] = text;
    record[f.rejectedBy] = reviewer;
    return {};
  }
  if (action === 'request_changes') {
    if (!text) throw new ReviewError('A note is required to request changes', 400);
    clearApprovals(kind, record);
    record[f.status] = 'draft';
    delete record[f.rejected];
    delete record[f.rejectedBy];
    record[f.request] = { by: reviewer, note: text };
    return { change: { by: reviewer, note: text } };
  }
  throw new ReviewError(`Unknown decision "${action}"`);
}

/** The record an item id names, with the records of its file. */
export function locate(id) {
  const { kind, key } = parseId(id);
  const spec = KINDS[kind];
  const rows = readJson(spec.file);
  if (!rows) throw new ReviewError(`${spec.file} not found`, 404);
  if (spec.single) {
    if (!rows[`${spec.prefix}en`]) throw new ReviewError('There is no headline to review yet', 409);
    return { kind, key, spec, rows, record: rows };
  }
  const record = rows.find((r) => spec.key(r) === key);
  if (!record) throw new ReviewError(`${id} not found`, 404);
  return { kind, key, spec, rows, record };
}

/** Decides one item, writes its file atomically and rebuilds manifest.json. Returns what the server logs. */
export function decide({ reviewer, id, action, note }) {
  const { kind, spec, rows, record } = locate(id);
  const result = applyDecision(kind, record, { reviewer, action, note });
  writeJsonAtomic(dataPath(spec.file), rows);
  rebuildManifest();
  return { kind, id, record, ...result };
}
