// The review rules (PRD §3.4 H3/H4), pure: what can be reviewed and what each decision does to a record.
// Shared by the local review server (scripts/review/items.mjs), the room and tests. backend/app/rules.py is the review API's port of it.
import { REVIEWERS } from './reviewers.js';

export const FULL_REVIEW = 2; // the two-member rule (PRD §3.4 H4): an item is fully reviewed with two different members
export const taipeiToday = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);

/** REQUIRED_APPROVALS (1 or 2, default 2) from a raw setting; throws on anything else. */
export function parseApprovals(raw) {
  const s = String(raw ?? '').trim() || String(FULL_REVIEW);
  const n = Number(s);
  if (!Number.isInteger(n) || n < 1 || n > FULL_REVIEW) throw new Error(`REQUIRED_APPROVALS must be 1 or ${FULL_REVIEW}, got "${s}"`);
  return n;
}

// Each reviewable kind: the file it lives in and how one record is named. Ids look like "rec:REC-003".
export const KINDS = {
  verdict: { file: 'verdicts.json', key: (r) => `${r.platform}:${r.rated_date}`, agent: 'research-synthesist' },
  outlet: { file: 'outlets.json', key: (r) => `${r.outlet}:${r.rated_date}`, agent: 'research-synthesist' },
  rec: { file: 'recommendations.json', key: (r) => r.rec_id, agent: 'business-strategist' },
  brief: { file: 'watch_briefs.json', key: (r) => r.week, agent: 'business-strategist' },
};

/** A refusal the review server answers with: an HTTP status and a code from src/lib/reviewErrors.js (the room translates it). */
export class ReviewError extends Error {
  constructor(message, status = 400, code = 'bad_request') { super(message); this.status = status; this.code = code; }
}

export function parseId(id) {
  const m = /^([a-z]+):(.+)$/.exec(String(id ?? ''));
  if (!m || !KINDS[m[1]]) throw new ReviewError(`Unknown item "${id}"`, 400, 'unknown_item');
  return { kind: m[1], key: m[2] };
}
export const itemId = (kind, record) => `${kind}:${KINDS[kind].key(record)}`;

/** The record an item id names, in the rows of its file. */
export function findRecord(id, rows) {
  const { kind, key } = parseId(id);
  const spec = KINDS[kind];
  if (!rows) throw new ReviewError(`${spec.file} not found`, 404, 'item_missing');
  const record = rows.find((r) => spec.key(r) === key);
  if (!record) throw new ReviewError(`${id} not found`, 404, 'item_missing');
  return { kind, key, spec, record };
}

// Field names for the review state of a record.
const FIELDS = { status: 'status', approvals: 'approvals', by: 'approved_by', date: 'approved_date', rejected: 'rejected_reason', rejectedBy: 'rejected_by', request: 'change_request' };

/** The review state of one record, as the site and the server read it. */
export function reviewState(kind, record) {
  const f = FIELDS;
  const approvals = record[f.approvals] ?? (record[f.by] ? String(record[f.by]).split(/,\s*/) : []);
  return { status: record[f.status] ?? 'draft', approvals, approved_by: record[f.by] ?? null };
}

/** Clears every sign-off, so two members must approve the item again. */
export function clearApprovals(kind, record) {
  const f = FIELDS;
  record[f.approvals] = [];
  record[f.by] = null;
  delete record[f.date];
  return record;
}

/**
 * Applies one decision to a record in place. Returns { change } for "request_changes", which the caller
 * turns into an agent job. Throws ReviewError for anything the rules refuse.
 */
export function applyDecision(kind, record, { reviewer, action, note }, { required = FULL_REVIEW, refusePending = false } = {}) {
  if (!REVIEWERS.includes(reviewer)) throw new ReviewError(`"${reviewer}" is not a reviewer`, 403, 'not_reviewer');
  const f = FIELDS;
  const { status, approvals } = reviewState(kind, record);
  const text = String(note ?? '').trim();

  if (action === 'approve') {
    if (status === 'approved' && approvals.length >= FULL_REVIEW) throw new ReviewError('Already approved by two members', 409, 'already_full');
    if (status === 'rejected') throw new ReviewError('Rejected: request changes before approving again', 409, 'rejected_needs_changes');
    // An item waiting for its agent revision can't be approved, or the revision would wipe the sign-off.
    if (refusePending && record[f.request]) throw new ReviewError('Changes were requested: wait for the agent revision, then review it', 409, 'agent_pending');
    if (approvals.includes(reviewer)) throw new ReviewError(`${reviewer} has already approved this item; a second, different member must approve`, 409, 'already_signed');
    const next = [...approvals, reviewer];
    record[f.approvals] = next;
    if (next.length >= required) {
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
    if (!text) throw new ReviewError('A reason is required to reject', 400, 'reason_required');
    clearApprovals(kind, record);
    record[f.status] = 'rejected';
    record[f.rejected] = text;
    record[f.rejectedBy] = reviewer;
    return {};
  }
  if (action === 'request_changes') {
    if (!text) throw new ReviewError('A note is required to request changes', 400, 'note_required');
    clearApprovals(kind, record);
    record[f.status] = 'draft';
    delete record[f.rejected];
    delete record[f.rejectedBy];
    record[f.request] = { by: reviewer, note: text };
    return { change: { by: reviewer, note: text } };
  }
  throw new ReviewError(`Unknown decision "${action}"`);
}

/** The ISO week the current headline must come from: the last full week (Monday to Sunday) before `today`, Taipei time. */
export function headlineWeekDue(today = taipeiToday()) {
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 7 + 3 - ((d.getUTCDay() + 6) % 7)); // Thursday of last week
  const year = d.getUTCFullYear();
  const week = Math.floor((d - Date.UTC(year, 0, 1)) / 864e5 / 7) + 1;
  return `${year}-W${String(week).padStart(2, '0')}`;
}

/** True when an approved headline belongs to a brief older than the last full week: the site then shows "Awaiting approval". */
export const headlineIsStale = (week, today = taipeiToday()) => !week || week < headlineWeekDue(today);

/**
 * The Harbor headline is the latest brief's headline, once that brief is approved (PRD §5.7). A rejected brief is
 * skipped, as the site skips it in Summary. A draft latest brief, or an approved one from before the last full week,
 * leaves the headline waiting: the site shows "Awaiting approval" rather than an old week's headline.
 */
export function headlineFromBriefs(briefs, today = taipeiToday()) {
  const latest = briefs.filter((b) => b.status !== 'rejected').sort((a, b) => a.week.localeCompare(b.week)).at(-1);
  const approved = latest?.status === 'approved' && latest.headline_en && latest.headline_zh && !headlineIsStale(latest.week, today);
  return {
    headline_en: approved ? latest.headline_en : null,
    headline_zh: approved ? latest.headline_zh : null,
    headline_status: approved ? 'approved' : 'draft',
    headline_approved_by: approved ? latest.approved_by ?? null : null,
  };
}

