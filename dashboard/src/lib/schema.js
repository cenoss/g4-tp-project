// Schema checks for every data file (PRD v3 §2.6, §4.4, §5.5, §5.7). Pure, so the site and the Node scripts
// (apply-review, load-inbox) share one copy: a record the site would reject never reaches public/data.
import {
  ACTION_TYPES, ACTORS, HORIZONS, LEVERS, MONITORING, PLATFORMS, PRIORITIES, RATINGS, RELEVANCE, RESPONSES,
  RIVALS, SIGNALS, TRIGGERS, VERDICTS,
} from './model.js';

// A malformed file fails closed, exactly like a missing one.
const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const isStr = (v) => typeof v === 'string';
const isDate = (v) => isStr(v) && DATE.test(v);
const isStrOrNull = (v) => v === null || isStr(v);
const isNumOrNull = (v) => v === null || Number.isFinite(v);
const isList = (v, ok) => Array.isArray(v) && v.every(ok);
const oneOf = (list) => (v) => list.includes(v);
const orNull = (ok) => (v) => v === null || ok(v);
const optional = (ok) => (v) => v === undefined || v === null || ok(v);
const isUrl = (v) => isStr(v) && /^https?:\/\/\S+$/.test(v);

/** Checks every record against a field → predicate map; names the first bad record and field. */
const schema = (fields, label = (r) => '') => (rows) => {
  if (!Array.isArray(rows)) throw new Error('expected a list of records');
  rows.forEach((r, i) => {
    if (!r || typeof r !== 'object') throw new Error(`record ${i + 1}: not an object`);
    for (const [f, ok] of Object.entries(fields)) {
      if (!ok(r[f])) throw new Error(`record ${i + 1}${label(r) ? ` (${label(r)})` : ''}: invalid ${f}`);
    }
  });
  return rows;
};
const unique = (key) => (rows) => {
  const seen = new Set();
  for (const r of rows) {
    const k = key(r);
    if (seen.has(k)) throw new Error(`duplicate record ${k}`);
    seen.add(k);
  }
  return rows;
};
const pipe = (...fns) => (x) => fns.reduce((v, f) => f(v), x);

// A reviewer can reject an item; Summary mode hides it, Detail mode shows it with the reason (review mode).
const STATUSES = ['draft', 'approved', 'rejected'];
const rating = oneOf(RATINGS);
const ratingOrNull = orNull(rating);
const profileCell = (c) => c && isStr(c.en) && isStr(c.zh) && isList(c.ids, isStr);
const PROFILE_DIMS = ['audience_brand', 'content', 'channels', 'technology', 'finances_partners'];

export const VALIDATORS = {
  'events.json': pipe(schema({
    event_id: (v) => isStr(v) && /^EV-\d{8}-\d{3}$/.test(v),
    event_date: isDate,
    actor: oneOf(ACTORS),
    target: (v) => v === 'market' || ACTORS.includes(v),
    action_type: oneOf(ACTION_TYPES),
    signal: oneOf(SIGNALS),
    relevance: oneOf(RELEVANCE),
    responds_to: isStrOrNull,
    lag_days: (v) => v === null || Number.isInteger(v),
    summary_en: isStr, summary_zh: isStr,
    source_url: isUrl,
    checked_by: optional(isStr),
  }, (r) => r.event_id), unique((r) => r.event_id)),

  'figures.csv': pipe(schema({
    figure_id: (v) => isStr(v) && /^FIG-\d{4}$/.test(v),
    subject: isStr, metric: isStr,
    period: (v) => /^\d{4}(-\d{2}){0,2}$/.test(String(v)),
    value: Number.isFinite,
    unit: oneOf(['pct', 'count', 'rating', 'ntd_m']),
    source_name: isStr, source_url: isUrl,
    checked_by: optional(isStr),
  }, (r) => r.figure_id), unique((r) => r.figure_id)),

  'verdicts.json': pipe(schema({
    platform: oneOf(PLATFORMS),
    cooperation_value: rating, competition_pressure: rating,
    verdict: oneOf(VERDICTS),
    reason_en: isStr, reason_zh: isStr,
    evidence_ids: (v) => isList(v, isStr),
    rated_date: isDate,
    status: optional(oneOf(STATUSES)), rated_by: optional(isStr),
  }, (r) => r.platform), unique((r) => `${r.platform} ${r.rated_date}`)),

  'outlets.json': pipe(schema({
    outlet: oneOf(['ETtoday', ...RIVALS]),
    market_commonality: ratingOrNull, resource_similarity: ratingOrNull,
    monitoring_priority: orNull(oneOf(MONITORING)),
    awareness: ratingOrNull, motivation: ratingOrNull, capability: ratingOrNull, response_likelihood: ratingOrNull,
    profile: (p) => p && PROFILE_DIMS.every((d) => profileCell(p[d])),
    evidence_ids: (v) => isList(v, isStr),
    rated_date: isDate,
    status: optional(oneOf(STATUSES)), rated_by: optional(isStr),
  }, (r) => r.outlet), unique((r) => `${r.outlet} ${r.rated_date}`)),

  'recommendations.json': pipe(schema({
    rec_id: (v) => isStr(v) && /^REC-\d{3}$/.test(v),
    player: oneOf([...PLATFORMS, ...RIVALS, 'all']),
    verdict: orNull(oneOf(['partner', 'rival', 'both'])),
    lever: oneOf(LEVERS),
    action_en: isStr, action_zh: isStr, rationale_en: isStr, rationale_zh: isStr, goal_en: isStr, goal_zh: isStr,
    owner_role_en: isStr, owner_role_zh: isStr,
    evidence_ids: (v) => isList(v, isStr),
    impact: oneOf(['high', 'low']), feasibility: oneOf(['high', 'low']), priority: oneOf(PRIORITIES),
    horizon: oneOf(HORIZONS),
    revisit_trigger: oneOf(TRIGGERS),
    status: oneOf(STATUSES), approved_by: isStrOrNull,
  }, (r) => r.rec_id), unique((r) => r.rec_id)),

  'watch_briefs.json': pipe(schema({
    week: (v) => isStr(v) && /^\d{4}-W\d{2}$/.test(v),
    period_start: isDate, period_end: isDate, run_date: isDate,
    headline_en: isStrOrNull, headline_zh: isStrOrNull,
    moves: (v) => isList(v, (m) => m && isStr(m.event_id) && RESPONSES.includes(m.response) && isList(m.rec_ids, isStr)),
    rating_changes: (v) => isList(v, (c) => c && isStr(c.player) && isStr(c.rating) && rating(c.from) && rating(c.to)),
    triggers_fired: (v) => isList(v, (t) => t && TRIGGERS.includes(t.trigger) && isStrOrNull(t.player) && isStrOrNull(t.detail)),
    watch_next: (v) => isList(v, (w) => w && isDate(w.date) && isStr(w.label_en) && isStr(w.label_zh)),
    status: oneOf(STATUSES), approved_by: isStrOrNull,
  }, (r) => r.week), unique((r) => r.week)),
};
