import Papa from 'papaparse';
import { useEffect, useState } from 'react';
import {
  ACTION_TYPES, ACTORS, HORIZONS, LEVERS, MONITORING, PLATFORMS, PRIORITIES, RATINGS, RELEVANCE, RESPONSES,
  RIVALS, SIGNALS, TRIGGERS, VERDICTS,
} from './model.js';

// Every view reads exactly these files from /data (PRD v3 §4.4).
export const DATA_FILES = [
  'events.json',
  'figures.csv',
  'emi_stock_daily.csv',
  'verdicts.json',
  'outlets.json',
  'recommendations.json',
  'watch_briefs.json',
];

const BASE = `${import.meta.env.BASE_URL}data/`;

// PRD file convention: missing values are empty in CSV and null in JSON, never zero.
// Papa's dynamicTyping turns "" into "", so normalise empties to null explicitly.
function parseCsv(text) {
  const { data, errors } = Papa.parse(text.trim(), { header: true, dynamicTyping: true, skipEmptyLines: true });
  if (errors.length) throw new Error(errors[0].message);
  return data.map((row) =>
    Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v === '' || v === undefined ? null : v])),
  );
}

// ───────── Schema checks: a malformed file fails closed, exactly like a missing one ─────────
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const isStr = (v) => typeof v === 'string';
const isDate = (v) => isStr(v) && DATE.test(v);
const isStrOrNull = (v) => v === null || isStr(v);
const isNumOrNull = (v) => v === null || Number.isFinite(v);
const isList = (v, ok) => Array.isArray(v) && v.every(ok);
const oneOf = (list) => (v) => list.includes(v);
const orNull = (ok) => (v) => v === null || ok(v);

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

const rating = oneOf(RATINGS);
const ratingOrNull = orNull(rating);
const profileCell = (c) => c && isStr(c.en) && isStr(c.zh) && isList(c.ids, isStr);
const PROFILE_DIMS = ['audience_brand', 'content', 'channels', 'technology', 'finances_partners'];

const VALIDATORS = {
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
    source_url: isStr,
  }, (r) => r.event_id), unique((r) => r.event_id)),

  'figures.csv': pipe(schema({
    figure_id: (v) => isStr(v) && /^FIG-\d{4}$/.test(v),
    subject: isStr, metric: isStr,
    period: (v) => /^\d{4}(-\d{2}){0,2}$/.test(String(v)),
    value: Number.isFinite,
    unit: oneOf(['pct', 'count', 'rating', 'ntd_100m', 'ntd_m']),
    source_name: isStr,
  }, (r) => r.figure_id), unique((r) => r.figure_id)),

  'emi_stock_daily.csv': schema({ date: isDate, close: Number.isFinite, change_pct: isNumOrNull }, (r) => r.date),

  'verdicts.json': pipe(schema({
    platform: oneOf(PLATFORMS),
    cooperation_value: rating, competition_pressure: rating,
    verdict: oneOf(VERDICTS),
    reason_en: isStr, reason_zh: isStr,
    evidence_ids: (v) => isList(v, isStr),
    rated_date: isDate,
  }, (r) => r.platform), unique((r) => `${r.platform} ${r.rated_date}`)),

  'outlets.json': pipe(schema({
    outlet: oneOf(['ETtoday', ...RIVALS]),
    market_commonality: ratingOrNull, resource_similarity: ratingOrNull,
    monitoring_priority: orNull(oneOf(MONITORING)),
    awareness: ratingOrNull, motivation: ratingOrNull, capability: ratingOrNull, response_likelihood: ratingOrNull,
    profile: (p) => p && PROFILE_DIMS.every((d) => profileCell(p[d])),
    evidence_ids: (v) => isList(v, isStr),
    rated_date: isDate,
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
    status: oneOf(['draft', 'approved']), approved_by: isStrOrNull,
  }, (r) => r.rec_id), unique((r) => r.rec_id)),

  'watch_briefs.json': pipe(schema({
    week: (v) => isStr(v) && /^\d{4}-W\d{2}$/.test(v),
    period_start: isDate, period_end: isDate, run_date: isDate,
    headline_en: isStrOrNull, headline_zh: isStrOrNull,
    moves: (v) => isList(v, (m) => m && isStr(m.event_id) && RESPONSES.includes(m.response) && isList(m.rec_ids, isStr)),
    rating_changes: (v) => isList(v, (c) => c && isStr(c.player) && isStr(c.rating) && rating(c.from) && rating(c.to)),
    triggers_fired: (v) => isList(v, (t) => t && TRIGGERS.includes(t.trigger) && isStrOrNull(t.player) && isStrOrNull(t.detail)),
    emi_context: (e) => e && isNumOrNull(e.week_close) && isNumOrNull(e.week_change_pct),
    watch_next: (v) => isList(v, (w) => w && isDate(w.date) && isStr(w.label_en) && isStr(w.label_zh)),
    status: oneOf(['draft', 'approved']), approved_by: isStrOrNull,
  }, (r) => r.week), unique((r) => r.week)),
};

async function loadFile(name) {
  const res = await fetch(BASE + name, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  const parsed = name.endsWith('.csv') ? parseCsv(await res.text()) : await res.json();
  return VALIDATORS[name] ? VALIDATORS[name](parsed) : parsed;
}

const keyOf = (name) => name.replace(/\.(csv|json)$/, '');

/**
 * Loads one data file, for a page outside the dashboard's frame that shows a little of it.
 * `status` is 'loading', then 'ready' or 'failed'; `data` is null unless the file loaded and passed its check.
 */
export function useFile(name) {
  const [state, setState] = useState({ status: 'loading', data: null });
  useEffect(() => {
    let cancelled = false;
    loadFile(name)
      .then((data) => ({ status: 'ready', data }), () => ({ status: 'failed', data: null }))
      .then((loaded) => { if (!cancelled) setState(loaded); });
    return () => { cancelled = true; };
  }, [name]);
  return state;
}

/**
 * Loads the manifest and every data file. A file that fails to load or fails its schema check is
 * reported in `errors` and left undefined, so its panels show an error state instead of guessing (fail closed).
 */
export function useDashboardData() {
  const [state, setState] = useState({ status: 'loading', manifest: null, data: {}, errors: {} });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const manifest = await loadFile('manifest.json').catch(() => null);
      const results = await Promise.allSettled(DATA_FILES.map(loadFile));
      if (cancelled) return;
      const data = {};
      const errors = {};
      results.forEach((r, i) => {
        const key = keyOf(DATA_FILES[i]);
        if (r.status === 'fulfilled') data[key] = r.value;
        else errors[key] = r.reason?.message ?? 'Failed to load';
      });
      setState({ status: 'ready', manifest, data, errors });
    })();
    return () => { cancelled = true; };
  }, []);

  return state;
}
