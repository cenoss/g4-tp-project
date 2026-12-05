// Staging area: rows in the PRD §2.6 schema, candidate details for the tagger, the run log and the query log.
// Nothing here touches public/data.
import { existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';
import Papa from 'papaparse';
import { EVENT_COLUMNS, FIGURE_COLUMNS, PATHS, WEEKLY_CAP } from './config.mjs';
import { daysApart, isoWeek, sameEvent } from './rules.mjs';

export const file = (name) => join(PATHS.staging, name);
mkdirSync(PATHS.staging, { recursive: true });

export function readCsv(path) {
  if (!existsSync(path)) return [];
  const text = readFileSync(path, 'utf8').trim();
  if (!text) return [];
  return Papa.parse(text, { header: true, skipEmptyLines: true }).data;
}
export function writeCsv(path, columns, rows) {
  writeFileSync(path, `${Papa.unparse({ fields: columns, data: rows.map((r) => columns.map((c) => r[c] ?? '')) }, { newline: '\n' })}\n`);
}
const readJsonl = (path) => (existsSync(path) ? readFileSync(path, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);
export function readVerified(name) {
  const p = join(PATHS.verified, name);
  if (!existsSync(p)) return [];
  return name.endsWith('.csv') ? readCsv(p) : JSON.parse(readFileSync(p, 'utf8'));
}

// ───────── run log (PRD §3.5: run date, agent, query or source, error type, action taken, outcome) ─────────
const LOG_COLUMNS = ['run_date', 'agent', 'query_or_source', 'error_type', 'action_taken', 'outcome'];
export function makeLogger(runDate, { agent = 'collector', write = true } = {}) {
  const path = file('run_log.csv');
  if (write && !existsSync(path)) writeFileSync(path, `${LOG_COLUMNS.join(',')}\n`);
  const entries = [];
  const log = (source) => (type, detail, action = 'skipped', outcome = 'Logged') => {
    const row = { run_date: runDate, agent, query_or_source: `${source}: ${detail}`, error_type: type, action_taken: action, outcome };
    entries.push(row);
    if (write) appendFileSync(path, `${Papa.unparse({ fields: LOG_COLUMNS, data: [LOG_COLUMNS.map((c) => row[c])] }, { header: false })}\n`);
  };
  return { for: log, entries };
}

export function writeQueryLog(runDate, scope, stats) {
  const path = file('query_log.csv');
  const cols = ['run_date', 'scope', 'query', 'language', 'hits'];
  if (!existsSync(path)) writeFileSync(path, `${cols.join(',')}\n`);
  const data = [...stats].map(([q, v]) => [runDate, scope, q, v.language, v.hits]);
  if (data.length) appendFileSync(path, `${Papa.unparse({ fields: cols, data }, { header: false })}\n`);
}

// ───────── events ─────────
const nextId = (taken, prefix, make) => { let n = 1; while (taken.has(make(n))) n++; return make(n); };

export function openStaging() {
  const events = readCsv(file('events.csv'));
  const figures = readCsv(file('figures.csv'));
  const candidates = readJsonl(file('candidates.jsonl'));
  // Rows a person said no to, and rows the Evidence Analyst rejected while tagging, are never staged again.
  const rejected = [...readCsv(file('review_log.csv')).filter((r) => r.decision === 'n'), ...readCsv(file('tag_rejected.csv')).map((r) => ({ ...r, kind: 'event' }))];
  const verifiedEvents = readVerified('events.json');
  const verifiedFigures = readVerified('figures.csv');

  const urls = new Set([...events, ...verifiedEvents, ...rejected.filter((r) => r.kind === 'event')].map((e) => e.source_url));
  const eventIds = new Set([...events, ...verifiedEvents, ...rejected].map((e) => e.event_id ?? e.id));
  const figureIds = new Set([...figures, ...verifiedFigures, ...rejected].map((f) => f.figure_id ?? f.id));
  const titleOf = new Map(candidates.map((c) => [c.event_id, c.title]));
  const known = events.map((e) => ({ id: e.event_id, actor: e.actor, date: e.event_date, title: titleOf.get(e.event_id) ?? '', tier: Number(e.source_tier) }));
  const weekCount = new Map();
  for (const e of events) { const k = `${e.actor}|${isoWeek(e.event_date)}`; weekCount.set(k, (weekCount.get(k) ?? 0) + 1); }
  const added = { events: [], figures: [] };
  const stats = { added: 0, duplicates: 0, capped: 0 };

  return {
    stats,
    /**
     * Stages one kept candidate (PRD §2.7). Returns 'added', 'duplicate' or 'capped'.
     * `c`: { date, actor, target, title, excerpt, url, sourceName, tier, topics, mentions, queries, sourceId, manual }
     * A `manual` row (from data_inbox) is a person's own record: the loader has already skipped exact repeats, so one page may
     * carry several events, and the collectors' link, look-alike and weekly-cap rules do not apply.
     */
    addEvent(c, extra = {}) {
      if (!c.manual && urls.has(c.url)) { stats.duplicates++; return 'duplicate'; }
      const twin = c.manual ? null : known.find((k) => sameEvent({ actor: c.actor, date: c.date, title: c.title }, k));
      if (twin) {
        // Same event reported twice: keep the better source (tier 1 beats 2 beats 3), note the other link.
        stats.duplicates++;
        const row = events.find((e) => e.event_id === twin.id);
        if (row && c.tier < Number(row.source_tier)) {
          candidatesNote(candidates, twin.id, { also_sources: [row.source_url] });
          Object.assign(row, { source_name: c.sourceName, source_url: c.url, source_tier: c.tier });
          urls.add(c.url);
        } else candidatesNote(candidates, twin.id, { also_sources: [c.url] });
        return 'duplicate';
      }
      const week = `${c.actor}|${isoWeek(c.date)}`;
      if (!c.manual && (weekCount.get(week) ?? 0) >= WEEKLY_CAP) { stats.capped++; return 'capped'; }
      const stamp = c.date.replaceAll('-', '');
      const id = nextId(eventIds, 'EV', (n) => `EV-${stamp}-${String(n).padStart(3, '0')}`);
      eventIds.add(id); urls.add(c.url); weekCount.set(week, (weekCount.get(week) ?? 0) + 1);
      const row = {
        event_id: id, event_date: c.date, actor: c.actor, target: c.target ?? '',
        source_name: c.sourceName, source_url: c.url, source_tier: c.tier, ...extra,
      };
      events.push(row); added.events.push(row);
      known.push({ id, actor: c.actor, date: c.date, title: c.title, tier: c.tier });
      candidates.push({ event_id: id, title: c.title, excerpt: c.excerpt ?? '', topics: c.topics, mentions: c.mentions, queries: c.queries.slice(0, 6).map((q) => `${q.actorTerm} + ${q.topicTerm}`), source_id: c.sourceId, submitted_by: c.submittedBy ?? '', also_sources: [] });
      stats.added++;
      return 'added';
    },
    /** Stages a figure. Returns 'added' or 'duplicate' (same subject, metric, detail and period). */
    addFigure(f) {
      const same = (x) => x.subject === f.subject && x.metric === f.metric && (x.detail ?? '') === (f.detail ?? '') && String(x.period) === String(f.period);
      if ([...figures, ...verifiedFigures].some(same)) { stats.duplicates++; return 'duplicate'; }
      const id = nextId(figureIds, 'FIG', (n) => `FIG-${String(n).padStart(4, '0')}`);
      figureIds.add(id);
      const row = { figure_id: id, detail: '', ...f };
      figures.push(row); added.figures.push(row); stats.added++;
      return 'added';
    },
    save() {
      writeCsv(file('events.csv'), EVENT_COLUMNS, events.sort((a, b) => a.event_date.localeCompare(b.event_date) || a.event_id.localeCompare(b.event_id)));
      writeCsv(file('figures.csv'), FIGURE_COLUMNS, figures);
      const latest = new Map(candidates.map((c) => [c.event_id, c])); // a re-staged row replaces its earlier candidate
      writeFileSync(file('candidates.jsonl'), [...latest.values()].map((c) => JSON.stringify(c)).join('\n') + (candidates.length ? '\n' : ''));
      return added;
    },
  };
}

function candidatesNote(candidates, id, { also_sources }) {
  const c = candidates.find((x) => x.event_id === id);
  if (c) c.also_sources = [...new Set([...(c.also_sources ?? []), ...also_sources])];
}
export { daysApart };
