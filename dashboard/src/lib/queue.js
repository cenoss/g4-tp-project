// The analysts' review queue (pure). One list of every reviewable item: the current round of each platform and
// outlet (ETtoday included), every action card, every weekly brief. Counts, groups, filters, the next item to act on,
// the inspector's rule checks and the decisions history all come from here, so the room and the tests share one copy.
import { FULL_REVIEW, approversOf } from './approval.js';
import { cardIssues, likelihoodFor, monitoringFor, outletBoard, verdictBoard, verdictFor } from './model.js';

export { FULL_REVIEW };
export const KIND_ORDER = ['verdict', 'outlet', 'rec', 'brief'];
/** Display groups, in order. `revised` is bucket `first` plus a revision in the log. */
export const GROUP_ORDER = ['revised', 'second', 'first', 'changes', 'rejected', 'done'];
export const ACTION_GROUPS = ['revised', 'second', 'first'];
export const OWNER = { verdict: 'research-synthesist', outlet: 'research-synthesist', rec: 'business-strategist', brief: 'business-strategist' };
/** Must equal scripts/review/items.mjs KINDS[k].key (checked by scripts/review/queue-parity.test.mjs). */
export const ITEM_KEY = {
  verdict: (r) => `${r.platform}:${r.rated_date}`,
  outlet: (r) => `${r.outlet}:${r.rated_date}`,
  rec: (r) => r.rec_id,
  brief: (r) => r.week,
};
const FILE_OF = { verdict: 'verdicts', outlet: 'outlets', rec: 'recommendations', brief: 'watch_briefs' };

/** Sign-offs on a record. The W48 brief has only `approved_by`. */
export const signOffs = (r) => (Array.isArray(r?.approvals) ? r.approvals : approversOf(r?.approved_by));

export function bucketOf(r) {
  const status = r.status ?? 'draft';
  const n = signOffs(r).length;
  if (status === 'rejected') return 'rejected';
  if (r.change_request) return 'changes';
  if (n >= FULL_REVIEW) return 'done';
  if (n === 1) return 'second';
  return 'first';
}
/** Sign-offs still missing. Independent of REQUIRED_APPROVALS: the two-member rule always wants two. */
export const needOf = (bucket, r) => (['first', 'second', 'changes'].includes(bucket) ? Math.max(0, FULL_REVIEW - signOffs(r).length) : 0);

function makeItem(kind, record) {
  const key = ITEM_KEY[kind](record);
  const bucket = bucketOf(record);
  const approvals = signOffs(record);
  return {
    id: `${kind}:${key}`, kind, key, record, status: record.status ?? 'draft', approvals, bucket,
    need: needOf(bucket, record), owner: OWNER[kind],
    inconsistent: (record.status === 'approved' && approvals.length === 0) || undefined,
  };
}

/** Every reviewable item, in a stable order (kind, then key). Missing files contribute nothing. */
export function reviewQueue(data = {}) {
  const out = [];
  for (const p of verdictBoard(data.verdicts ?? [])) out.push(makeItem('verdict', p.current));
  for (const o of outletBoard(data.outlets ?? [])) out.push(makeItem('outlet', o.current));
  for (const r of data.recommendations ?? []) out.push(makeItem('rec', r));
  for (const b of data.watch_briefs ?? []) out.push(makeItem('brief', b));
  return out;
}

const byTime = (a, b) => String(a.time).localeCompare(String(b.time));

/** Log rows for one item, newest first. */
export const itemHistory = (id, rows = []) => rows.filter((r) => r.item === id).sort(byTime).reverse();

/** The latest log row for the item is an agent's revision, with no decision since. `fields` comes from jobs (state A). */
export function revisedFlag(id, rows = [], jobs = null) {
  const mine = rows.filter((r) => r.item === id).sort(byTime);
  const last = mine.at(-1);
  if (!last || last.decision !== 'revised') return null;
  const job = last.job ?? null;
  const fields = jobs?.find((j) => j.id === job)?.fields?.[id] ?? null;
  return { at: last.time, agent: last.reviewer, job, fields };
}

/** The record lists a sign-off that the log never recorded since the last clearing event (the W48 brief). */
export function logGap(item, rows = []) {
  const mine = rows.filter((r) => r.item === item.id).sort(byTime);
  let since = mine;
  for (let i = mine.length - 1; i >= 0; i--) if (['reject', 'request_changes', 'revised'].includes(mine[i].decision)) { since = mine.slice(i + 1); break; }
  return item.approvals.some((name) => !since.some((r) => r.decision === 'approve' && r.reviewer === name));
}

/** Display group of one item. */
export const groupOf = (item, rows = []) => (item.bucket === 'first' && revisedFlag(item.id, rows) ? 'revised' : item.bucket);

const cmp = (a, b) => (GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group))
  || (KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind))
  || String(a.key).localeCompare(String(b.key));

/** Items with their display group, in the one order the list and "next" both use. */
export function displayOrder(items, rows = []) {
  return items.map((i) => ({ ...i, group: groupOf(i, rows) })).sort(cmp);
}

export const isActionable = (item, name) => ACTION_GROUPS.includes(item.group) && !(name && item.approvals.includes(name));

/**
 * The next item the reviewer can act on after `fromId`, walking the display order (and wrapping). Only revised,
 * second and first count (never change-requested items, R8). `prevOrder` is the id order before the decision, so
 * "next" follows where the reviewer was even though the decided item has moved group.
 */
export function nextActionable(ordered, fromId, name, prevOrder = null) {
  const byId = new Map(ordered.map((i) => [i.id, i]));
  const ids = prevOrder ? [...prevOrder.filter((id) => byId.has(id) || id === fromId), ...ordered.map((i) => i.id).filter((id) => !prevOrder.includes(id))] : ordered.map((i) => i.id);
  const n = ids.length;
  const start = ids.indexOf(fromId);
  for (let k = start < 0 ? 0 : 1; k <= n; k++) {
    const item = byId.get(ids[((start < 0 ? 0 : start) + k) % n]);
    if (item && isActionable(item, name)) return item;
  }
  return null;
}

/** Counts from the unfiltered queue. `incomplete` lists review files that failed, so no partial total looks complete. */
export function queueCounts(items, rows = [], errors = {}) {
  const c = { revised: 0, second: 0, first: 0, changes: 0, rejected: 0, done: 0 };
  let outstanding = 0;
  for (const i of items) {
    c[groupOf(i, rows)] += 1;
    if (['first', 'second', 'changes'].includes(i.bucket)) outstanding += i.need;
  }
  const incomplete = Object.values(FILE_OF).filter((k) => errors?.[k]);
  return {
    ...c, needsAction: c.revised + c.second + c.first, open: c.revised + c.first + c.second + c.changes,
    outstanding, total: items.length, incomplete,
  };
}

/** S1: of the needs-action items, the ones this reviewer can sign and the ones waiting on another member. */
export function forReviewer(items, name, rows = []) {
  const open = items.filter((i) => ACTION_GROUPS.includes(i.group ?? groupOf(i, rows)));
  return { canSign: open.filter((i) => !i.approvals.includes(name)), waiting: open.filter((i) => i.approvals.includes(name)) };
}

/** A fresh run's scope: this agent's drafts in the newest round (jobs.mjs draftItems). null for the tagging agent. */
export function freshScope(items, agent) {
  if (agent === 'evidence-analyst') return null;
  return items.filter((i) => i.owner === agent && i.status === 'draft');
}

/** Filter by the text box: id, key, or the words of the item's titles. */
export function matchesText(item, q) {
  const s = String(q ?? '').trim().toLowerCase();
  if (!s) return true;
  const r = item.record;
  const hay = [item.id, item.key, r.platform, r.outlet, r.rec_id, r.week, r.action_en, r.action_zh, r.headline_en, r.headline_zh].filter(Boolean).join(' ').toLowerCase();
  return hay.includes(s);
}

const known = (data) => (data.events && data.figures
  ? new Set([...data.events.filter((e) => e.checked_by).map((e) => e.event_id), ...data.figures.map((f) => f.figure_id)])
  : null);
const oneMissing = (r, base) => !!r[`${base}_en`] !== !!r[`${base}_zh`];

/** Issue codes for the inspector, mirroring what the server would refuse (checkRevised). Empty = rule checks pass. */
export function ruleChecks(item, data = {}) {
  const r = item.record;
  const out = [];
  if (item.kind === 'verdict') {
    if (verdictFor(r.cooperation_value, r.competition_pressure) !== r.verdict) out.push('rule_verdict_mismatch');
    if (oneMissing(r, 'reason')) out.push('rule_missing_language');
  }
  if (item.kind === 'outlet' && r.outlet !== 'ETtoday') {
    if (monitoringFor(r.market_commonality, r.resource_similarity) !== r.monitoring_priority) out.push('rule_monitoring_mismatch');
    if (likelihoodFor(r.awareness, r.motivation, r.capability) !== r.response_likelihood) out.push('rule_likelihood_mismatch');
  }
  if (item.kind === 'rec') {
    for (const code of cardIssues(r, verdictBoard(data.verdicts ?? []))) out.push(`issue_${code}`);
    if (['action', 'rationale', 'goal'].some((b) => oneMissing(r, b))) out.push('rule_missing_language');
  }
  if (item.kind === 'brief') {
    const events = data.events ? new Set(data.events.map((e) => e.event_id)) : null;
    const recs = data.recommendations ? new Set(data.recommendations.map((c) => c.rec_id)) : null;
    if (events && (r.moves ?? []).some((m) => !events.has(m.event_id))) out.push('rule_brief_unknown_event');
    if (recs && (r.moves ?? []).some((m) => (m.rec_ids ?? []).some((id) => !recs.has(id)))) out.push('rule_brief_unknown_card');
    if (oneMissing(r, 'headline')) out.push('rule_missing_language');
  }
  const ids = known(data);
  if (ids && evidenceOf(item).some((id) => !ids.has(id))) out.push('rule_unknown_evidence');
  return out;
}

/** Every evidence id an item cites (outlet profile blocks included). */
export function evidenceOf(item) {
  const r = item.record;
  const ids = [...(r.evidence_ids ?? [])];
  if (item.kind === 'outlet') for (const block of Object.values(r.profile ?? {})) ids.push(...(block?.ids ?? []));
  return [...new Set(ids)];
}

/** Jobs for a revise request that are still waiting or running (Approve is not offered then: R1). */
export const pendingRevision = (itemId, jobs) => (jobs ?? []).find((j) => j.type === 'revise' && j.item === itemId && (j.status === 'queued' || j.status === 'running')) ?? null;
