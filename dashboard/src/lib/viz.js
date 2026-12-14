// Pure data derivations for the charts: ISO weeks, coverage, ticks, figure series and the sentences computed from them.
// Everything here reads loaded records only. No estimate, forecast or smoothing lives in this file. Tested in viz.test.mjs.
import { ACTORS, PLATFORMS, RIVALS } from './model.js';

export const DAY = 864e5;
const utc = (iso) => new Date(`${iso}T00:00:00Z`);
export const isoOf = (d) => d.toISOString().slice(0, 10);
export const addDays = (iso, n) => isoOf(new Date(utc(iso).getTime() + n * DAY));
export const dayDiff = (a, b) => Math.round((utc(b) - utc(a)) / DAY);

// ── ISO weeks (Monday start), the unit of the weekly brief ──
export function isoWeekOf(iso) {
  const d = utc(iso);
  const dow = (d.getUTCDay() + 6) % 7; // Monday = 0
  const thursday = new Date(d.getTime() + (3 - dow) * DAY);
  const year = thursday.getUTCFullYear();
  const week = Math.floor((thursday.getTime() - Date.UTC(year, 0, 1)) / DAY / 7) + 1;
  return `${year}-W${String(week).padStart(2, '0')}`;
}
/** Monday of an ISO week id such as 2026-W48. */
export function weekStart(id) {
  const [y, w] = id.split('-W').map(Number);
  const jan4 = new Date(Date.UTC(y, 0, 4));
  const monday1 = jan4.getTime() - ((jan4.getUTCDay() + 6) % 7) * DAY;
  return isoOf(new Date(monday1 + (w - 1) * 7 * DAY));
}
export const weekEnd = (id) => addDays(weekStart(id), 6);
/** Week ids from the week of `from` to the week of `to`, inclusive. */
export function weeksBetween(from, to) {
  const out = [];
  for (let d = weekStart(isoWeekOf(from)); d <= to; d = addDays(d, 7)) out.push(isoWeekOf(d));
  return out;
}
export const shortWeek = (id) => `W${id.slice(-2)}`;

// ── Signals ──
export const SIGNAL_ORDER = ['cooperation', 'both', 'competition', 'neutral'];
const REL_RANK = { high: 0, moderate: 1, low: 2 };
export const bySignalThenDate = (a, b) => SIGNAL_ORDER.indexOf(a.signal) - SIGNAL_ORDER.indexOf(b.signal) || a.event_date.localeCompare(b.event_date) || a.event_id.localeCompare(b.event_id);
export const byDateThenId = (a, b) => a.event_date.localeCompare(b.event_date) || a.event_id.localeCompare(b.event_id);
export const relRank = (e) => REL_RANK[e.relevance] ?? 3;

// ── Coverage: what the collection actually reached (manifest.coverage) ──
const SOURCE_ACTOR = [[/^google/, 'Google'], [/^meta/, 'Meta'], [/^youtube/, 'YouTube'], [/^line/, 'LINE'], [/^ettoday$/, 'ETtoday'], [/^nownews$/, 'NOWnews'], [/^tvbs$/, 'TVBS'], [/^setn$/, 'SETN']];
export const actorOfSource = (id) => SOURCE_ACTOR.find(([re]) => re.test(id))?.[1] ?? null;

/**
 * Reads manifest.coverage into per-actor windows. Null when the release carries no coverage (the sample), so nothing is
 * hatched or qualified on a guess. An actor whose sources were never reached has `reached: false`.
 */
export function readCoverage(manifest) {
  const c = manifest?.coverage;
  if (!c || !Array.isArray(c.sources)) return null;
  const byActor = new Map();
  for (const s of c.sources) {
    const a = actorOfSource(s.id);
    if (!a) continue;
    const cur = byActor.get(a) ?? { actor: a, group: s.group, from: null, to: null, reached: false };
    if (s.covered_from) {
      cur.reached = true;
      cur.from = !cur.from || s.covered_from < cur.from ? s.covered_from : cur.from;
      cur.to = !cur.to || (s.covered_to ?? '') > cur.to ? (s.covered_to ?? cur.to) : cur.to;
    }
    byActor.set(a, cur);
  }
  const notReached = (c.not_reached ?? []).map((n) => ACTORS.find((a) => a.toLowerCase() === String(n).toLowerCase()) ?? n);
  for (const a of notReached) if (byActor.has(a)) byActor.get(a).reached = false;
  return {
    byActor, notReached, teamAdded: !!c.team_added,
    pending: c.pending_from && c.pending_to ? { from: c.pending_from, to: c.pending_to } : null,
    platformFrom: c.platform_from ?? null, rivalFrom: c.rival_from ?? null, eventsTo: c.events_to ?? null,
  };
}

/** Spans of [start, end] where an actor's sources were not collected, as { from, to, kind }. Dates are inclusive. */
export function uncoveredSpans(cov, actor, start, end) {
  if (!cov) return [];
  const spans = [];
  const clip = (from, to, kind) => {
    const f = from < start ? start : from;
    const t = to > end ? end : to;
    if (f <= t) spans.push({ from: f, to: t, kind });
  };
  if (cov.pending) clip(cov.pending.from, cov.pending.to, 'pending');
  const w = cov.byActor.get(actor);
  if (w) {
    if (!w.reached) clip(start, end, 'never');
    else {
      if (w.from > start) clip(start, addDays(w.from, -1), 'before');
      if (w.to && dayDiff(w.to, end) > 7) clip(addDays(w.to, 1), end, 'after');
    }
  }
  return spans;
}

/** One line per coverage fact for the chart foot: actors that share a start date are grouped. */
export function coverageItems(cov) {
  if (!cov) return [];
  const groups = new Map();
  const never = [];
  for (const a of [...PLATFORMS, ...RIVALS]) {
    const w = cov.byActor.get(a);
    if (!w) continue;
    if (!w.reached) { never.push(a); continue; }
    if (!groups.has(w.from)) groups.set(w.from, []);
    groups.get(w.from).push(a);
  }
  const items = [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([from, actors]) => ({ actors, from }));
  if (never.length) items.push({ actors: never, never: true });
  return items;
}

/** The qualifier under "moves in the last 90 days": which source groups start after the window does. */
export function windowQualifier(cov, windowStart) {
  if (!cov) return [];
  return [['platforms', cov.platformFrom], ['rivals', cov.rivalFrom]].filter(([, from]) => from && from > windowStart).map(([group, from]) => ({ group, from }));
}

// ── Figures ──
const per = (v) => String(v);
export const figuresOf = (figures, metric, subject) => (figures ?? []).filter((f) => f.metric === metric && (!subject || f.subject === subject));
const sig1 = (v) => (Number.isInteger(v) ? String(v) : String(Number(v.toFixed(1))));

/** A signed difference in percentage points, with a real minus sign. */
export const signedPts = (n) => `${n > 0 ? '+' : n < 0 ? '−' : '±'}${Math.abs(n)}`;

/**
 * C1 model: brands sorted by the latest year's weekly use (the order never changes with the year picked), with every
 * recorded year of use and trust. A missing value is null, never 0.
 */
export function c1Model(figures) {
  const use = figuresOf(figures, 'weekly_use_pct');
  const years = [...new Set(use.map((f) => per(f.period)))].sort();
  const latest = years.at(-1);
  const brands = [...new Set(use.map((f) => f.subject))].map((brand) => {
    const row = { brand, use: {}, trust: {}, useIds: {}, trustIds: {} };
    for (const f of use.filter((x) => x.subject === brand)) { row.use[per(f.period)] = f.value; row.useIds[per(f.period)] = f.figure_id; }
    for (const f of figuresOf(figures, 'trust_pct', brand)) { row.trust[per(f.period)] = f.value; row.trustIds[per(f.period)] = f.figure_id; }
    return row;
  }).sort((a, b) => (b.use[latest] ?? -1) - (a.use[latest] ?? -1) || a.brand.localeCompare(b.brand));
  return { years, latest, brands };
}

/** The change from the previous recorded year to `year`, in points, or null when either value is missing. */
export function yearChange(row, metric, year, years) {
  const prev = years[years.indexOf(year) - 1];
  const a = row[metric][year], b = prev ? row[metric][prev] : null;
  if (a == null || b == null) return null;
  return { prev, pts: Math.round((a - b) * 100) / 100 };
}

/**
 * The sentence above C1, built from the figures only. Returns null when ETtoday's use or trust is missing for the year;
 * differences are left out (not guessed) when the previous year is missing.
 */
export function c1Sentence(model, year) {
  const row = model.brands.find((b) => b.brand === 'ETtoday');
  if (!row || row.use[year] == null || row.trust[year] == null) return null;
  const useC = yearChange(row, 'use', year, model.years);
  const trustC = yearChange(row, 'trust', year, model.years);
  return {
    year, use: row.use[year], trust: row.trust[year],
    useDelta: useC ? { prev: useC.prev, pts: useC.pts } : null, trustDelta: trustC ? { prev: trustC.prev, pts: trustC.pts } : null,
  };
}

export const compactCount = (v) => {
  if (v == null) return '—';
  if (v >= 1e9) return `${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `${(v / 1e6).toFixed(v >= 1e8 ? 1 : 2)}M`;
  if (v >= 1e3) return `${Math.round(v / 1e3)}K`;
  return String(v);
};

/** C3 snapshot: outlets sorted by subscribers, with the lifetime views, for the latest date only. */
export function youtubeSnapshot(figures) {
  const subs = figuresOf(figures, 'youtube_subscribers');
  const dates = [...new Set(subs.map((f) => per(f.period)))].sort();
  const date = dates.at(-1);
  const rows = subs.filter((f) => per(f.period) === date).map((f) => {
    const v = figuresOf(figures, 'youtube_views', f.subject).find((x) => per(x.period) === date);
    return { outlet: f.subject, subs: f.value, subsId: f.figure_id, views: v?.value ?? null, viewsId: v?.figure_id ?? null };
  }).sort((a, b) => b.subs - a.subs);
  return { date, dates, rows };
}

/** C4: app ratings as reported, for each outlet and store. Values keep at most one decimal and no trailing zero. */
export function appRatings(figures) {
  const rows = figuresOf(figures, 'app_rating');
  const outlets = [...new Set(rows.map((f) => f.subject))];
  const date = rows.map((f) => per(f.period)).sort().at(-1) ?? null;
  return {
    date,
    rows: outlets.map((outlet) => ({
      outlet,
      app_store: rows.find((f) => f.subject === outlet && f.detail === 'app_store') ?? null,
      google_play: rows.find((f) => f.subject === outlet && f.detail === 'google_play') ?? null,
    })),
  };
}
export const ratingText = (v) => (v == null ? '—' : sig1(v));

// ── Week ribbon (H1) and week strip ──
/** The 13 ISO weeks ending with the week of `end`, each with its moves in signal order (stacks read as composition). */
export function ribbonWeeks(moves, end, briefs = [], n = 13) {
  const last = isoWeekOf(end);
  const ids = [];
  for (let d = weekStart(last), i = 0; i < n; d = addDays(d, -7), i++) ids.unshift(isoWeekOf(d));
  const brief = new Map((briefs ?? []).map((b) => [b.week, b]));
  return ids.map((id) => ({
    id, start: weekStart(id), end: weekEnd(id), brief: brief.get(id) ?? null,
    moves: moves.filter((e) => isoWeekOf(e.event_date) === id).sort(bySignalThenDate),
  }));
}

const EV_ID = 'EV-\\d{8}-\\d{3}';
const EV_CITE = new RegExp(`\\s*[(（]\\s*${EV_ID}(?:\\s*[,，、;；]\\s*${EV_ID})*\\s*[)）]|\\s*${EV_ID}`, 'g');
/** A headline as readers see it: the evidence ids the agent cites in it ("… API (EV-20261209-004).") are taken out. */
export const withoutEvidenceIds = (text) => (text ? text.replace(EV_CITE, '').replace(/\s+([.,;:!?。，；：！？])/g, '$1').trim() : text);

/**
 * The move behind the approved headline. Uses manifest.headline_event_id when the release names one, then an EV id written in
 * the headline. Failing both, the one move of the headline's brief whose actor is named in the headline; ambiguous or no match: null.
 */
export function headlineMove(manifest, brief, eventById, lang = 'en') {
  if ((manifest?.headline_status ?? 'approved') !== 'approved') return null;
  const text = manifest?.[`headline_${lang}`] ?? manifest?.headline_en ?? '';
  const named = manifest?.headline_event_id ?? text.match(/EV-\d{8}-\d{3}/)?.[0];
  if (named && eventById.has(named)) return eventById.get(named);
  if (!brief) return null;
  const hits = brief.moves.map((m) => eventById.get(m.event_id)).filter((e) => e && [manifest?.headline_en, manifest?.headline_zh].some((h) => h?.includes(e.actor)));
  return hits.length === 1 ? hits[0] : null;
}

// ── Tables ──
export const RATING_RANK = { insufficient_evidence: 0, low: 1, moderate: 2, high: 3 };
/** Sort rows by a column. Nulls go last in both directions; text uses the locale collation. */
export function sortRows(rows, column, dir, locale = 'en') {
  if (!column || !dir) return rows;
  const collator = new Intl.Collator(locale);
  const val = (r) => (column.sortValue ? column.sortValue(r[column.key], r) : r[column.key]);
  const sign = dir === 'desc' ? -1 : 1;
  return [...rows].sort((a, b) => {
    const x = val(a), y = val(b);
    if (x == null && y == null) return 0;
    if (x == null) return 1;
    if (y == null) return -1;
    return sign * (typeof x === 'number' && typeof y === 'number' ? x - y : collator.compare(String(x), String(y)));
  });
}
/** "V3.lag_days.desc" → { chart, key, dir }, or null when malformed. */
export function parseSort(value) {
  const m = /^([A-Za-z0-9]+)\.([A-Za-z0-9_]+)\.(asc|desc)$/.exec(value ?? '');
  return m ? { chart: m[1], key: m[2], dir: m[3] } : null;
}
export const sortParam = (chart, key, dir) => (dir ? `${chart}.${key}.${dir}` : null);
/** default → ascending → descending → default */
export const nextDir = (dir) => (dir === 'asc' ? 'desc' : dir === 'desc' ? null : 'asc');
