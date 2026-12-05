// npm run collect [-- --source id,id --from YYYY-MM-DD --to YYYY-MM-DD --dry-run]
// Reads the permitted sources for the event window, applies PRD §2.5 and §2.7 and stages rows in data_staging/.
// Nothing is written to public/data. A source that fails is logged and the run goes on.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { EVENTS_FROM, EVENTS_TO, PATHS } from './config.mjs';
import { getText } from './http.mjs';
import { robotsReport } from './robots.mjs';
import { allQueries, classify, matchQueries, queryLanguage, queryText } from './rules.mjs';
import { file, makeLogger, openStaging, writeQueryLog } from './stage.mjs';
import * as newsrooms from './sources/newsrooms.mjs';
import * as sitemaps from './sources/sitemaps.mjs';
import * as linetoday from './sources/linetoday.mjs';
import * as youtube from './sources/youtube.mjs';
import * as apps from './sources/apps.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a, i, all) => (a.startsWith('--') ? [a.slice(2), all[i + 1]?.startsWith('--') || all[i + 1] == null ? true : all[i + 1]] : null)).filter(Boolean));
const window = { from: args.from ?? EVENTS_FROM, to: args.to ?? EVENTS_TO };
const dryRun = Boolean(args['dry-run']);
const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10); // run date, Taiwan calendar
const only = typeof args.source === 'string' ? new Set(args.source.split(',')) : null;

const EVENT_SOURCES = [
  ...newsrooms.SOURCES.map((s) => ({ ...s, read: newsrooms.read })),
  ...linetoday.SOURCES.map((s) => ({ ...s, read: linetoday.read })),
  ...sitemaps.SOURCES.map((s) => ({ ...s, read: sitemaps.read })),
];
const FIGURE_SOURCES = [
  { id: 'youtube', name: 'YouTube Data API v3', read: youtube.readFigures },
  { id: 'apps', name: 'Google Play and App Store', read: apps.readFigures },
];
const wanted = (s) => !only || only.has(s.id);

const logger = makeLogger(today, { write: !dryRun });
const staging = openStaging();
const queryStats = new Map(allQueries().map((q) => [queryText(q), { language: queryLanguage(q), hits: 0 }]));
const summary = { run_date: today, window, dry_run: dryRun, sources: {}, robots: [] };

// Left out of this release: their sitemaps have listed nothing since July. Noted in the run log, not read.
const DROPPED = { 'ettoday-house': 'ETtoday House', 'ettoday-pets': 'ETtoday Pets' };
for (const [id, name] of Object.entries(DROPPED)) logger.for(id)('source_dropped', `${name} sitemap is stale since July (latest item 20 Jul 2026); not read in this release`, 'dropped', 'Logged');

console.log(`Collecting events ${window.from} to ${window.to}${dryRun ? ' (dry run: nothing is written)' : ''}`);

for (const source of EVENT_SOURCES.filter(wanted)) {
  const log = logger.for(source.id);
  const ctx = { get: (url, opts) => getText(url, log, opts), log, window };
  const s = { seen: 0, in_window: 0, kept: 0, added: 0, duplicate: 0, capped: 0, dropped: {}, first_date: null, last_date: null };
  summary.sources[source.id] = s;
  let items = [];
  try { items = await source.read(source, ctx); } catch (e) { log('source_error', e.message); }
  const kept = [];
  for (const item of items) {
    s.seen++;
    if (item.date && (!s.first_date || item.date < s.first_date)) s.first_date = item.date;
    if (item.date && (!s.last_date || item.date > s.last_date)) s.last_date = item.date;
    for (const q of matchQueries(item)) { const st = queryStats.get(queryText(q)); if (st) st.hits++; }
    const verdict = classify(item, source, window);
    if (verdict.reason !== 'outside_window' && verdict.reason !== 'no_link_or_date') s.in_window++;
    if (!verdict.keep) { s.dropped[verdict.reason] = (s.dropped[verdict.reason] ?? 0) + 1; continue; }
    kept.push({ item, verdict });
  }
  s.kept = kept.length;
  // When an actor-week is over the cap, the stories matching the most queries stay (the topic term is narrowed).
  kept.sort((a, b) => b.verdict.queries.length - a.verdict.queries.length);
  for (const { item, verdict } of kept) {
    const result = staging.addEvent({
      date: item.date, actor: verdict.actor, target: verdict.target, title: item.title, excerpt: item.excerpt,
      url: item.url, sourceName: source.name, tier: source.tierFor(verdict.actor, item),
      topics: verdict.topics, mentions: verdict.mentions, queries: verdict.queries, sourceId: source.id,
    });
    s[result === 'added' ? 'added' : result === 'duplicate' ? 'duplicate' : 'capped']++;
  }
  if (s.seen && s.first_date && s.first_date > window.from) {
    log('coverage', `items reach back only to ${s.first_date}; ${window.from} to ${s.first_date} is not covered by this source`, 'noted', 'Logged');
  }
  console.log(`  ${source.id.padEnd(22)} seen ${String(s.seen).padStart(5)}  kept ${String(s.kept).padStart(4)}  staged ${String(s.added).padStart(4)}  reach ${s.first_date ?? '—'} → ${s.last_date ?? '—'}`);
}

for (const source of FIGURE_SOURCES.filter(wanted)) {
  const log = logger.for(source.id);
  const ctx = { get: (url, opts) => getText(url, log, opts), log, window };
  const s = { rows: 0, added: 0, duplicate: 0 };
  summary.sources[source.id] = s;
  try {
    for (const f of await source.read(ctx, today)) {
      s.rows++;
      s[staging.addFigure(f) === 'added' ? 'added' : 'duplicate']++;
    }
  } catch (e) { log('source_error', e.message); }
  console.log(`  ${source.id.padEnd(22)} rows ${String(s.rows).padStart(4)}  staged ${String(s.added).padStart(4)}`);
}

summary.youtube = youtube.report;
summary.robots = robotsReport.map((r) => ({ site: r.origin, robots: r.status, skipped_paths: r.skipped }));
// A run limited with --source keeps what the earlier run recorded for the other sources, so coverage stays complete.
if (only && !dryRun && existsSync(file('last_run.json'))) {
  const earlier = JSON.parse(readFileSync(file('last_run.json'), 'utf8'));
  if (earlier.window?.from === window.from && earlier.window?.to === window.to) {
    summary.sources = { ...earlier.sources, ...summary.sources };
    if (!only.has('youtube')) summary.youtube = earlier.youtube;
    summary.robots = [...(earlier.robots ?? []).filter((r) => !summary.robots.some((n) => n.site === r.site)), ...summary.robots];
  }
}
for (const id of Object.keys(DROPPED)) delete summary.sources[id]; // not part of this release
summary.dropped_sources = Object.keys(DROPPED);
summary.staging = staging.stats;
if (!dryRun) {
  staging.save();
  writeQueryLog(today, `${window.from}..${window.to}`, queryStats);
  writeFileSync(file('last_run.json'), `${JSON.stringify(summary, null, 2)}\n`);
}
if (youtube.report.channels.length) {
  console.log(`YouTube channels (quota ${youtube.report.quota_units} of ${youtube.QUOTA_STOP} units${youtube.report.quota_stopped ? ', STOPPED at the limit' : ''}):`);
  for (const c of youtube.report.channels) console.log(`  ${c.subject.padEnd(8)} ${c.handle.padEnd(13)} ${c.channel_id ?? '—'}  "${c.title ?? '—'}"  subs ${c.subscribers ?? '—'}  uploads read ${c.uploads_read}  ${c.status}`);
}
const skipped = summary.robots.filter((r) => r.skipped_paths.length || r.robots !== 'read');
console.log(`Staged ${staging.stats.added} new rows (${staging.stats.duplicates} duplicates, ${staging.stats.capped} over the weekly cap).`);
console.log(skipped.length ? `Skipped by robots.txt: ${skipped.map((r) => `${r.site} (${r.skipped_paths.length || r.robots})`).join(', ')}` : 'No site skipped by robots.txt.');
for (const e of logger.entries) console.log(`    log: ${e.query_or_source} [${e.error_type}]`);
console.log(`Run log: ${logger.entries.length} entries${dryRun ? '' : ` in ${file('run_log.csv').replace(PATHS.staging, 'data_staging')}`}`);
