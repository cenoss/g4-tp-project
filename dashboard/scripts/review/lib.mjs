// Shared by the review scripts: the verified files, and the manifest that describes them.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import Papa from 'papaparse';
import { FIGURE_COLUMNS, PATHS } from '../collect/config.mjs';
import { readCsv, writeCsv } from '../collect/stage.mjs';
import { DEFAULT_COVERAGE } from '../../src/lib/coverage.js';

export const REVIEWER = 'Peter';
export const taipeiToday = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
export const DATA_FILES = ['events.json', 'figures.csv', 'verdicts.json', 'outlets.json', 'recommendations.json', 'watch_briefs.json'];

const vpath = (name) => join(PATHS.verified, name);
export const readEvents = () => (existsSync(vpath('events.json')) ? JSON.parse(readFileSync(vpath('events.json'), 'utf8')) : []);
export const writeEvents = (rows) => writeFileSync(vpath('events.json'), `${JSON.stringify(rows, null, 2)}\n`);
export const readFigures = () => readCsv(vpath('figures.csv'));
export const writeFigures = (rows) => writeCsv(vpath('figures.csv'), FIGURE_COLUMNS, rows);

// Which kind of source each event source is, for the coverage line. Anything not listed is a platform source.
const OUTLET_GROUP = { ettoday: 'own', 'ettoday-house': 'own', 'ettoday-pets': 'own', nownews: 'rival', tvbs: 'rival', setn: 'rival' };
const readJson = (path) => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null);

/**
 * What the data actually covers, from the last collection run: for each source the first day it reached
 * (never before the event window). Per group: the earliest such day, and the day from which every source that returned
 * anything reaches, so the line shows both and claims no more than was read. Sources that returned nothing are listed apart.
 */
export function coverageFromRuns(old = null) {
  const run = readJson(join(PATHS.staging, 'last_run.json'));
  if (!run?.sources) return null;
  const sources = Object.entries(run.sources).filter(([, s]) => 'first_date' in s).map(([id, s]) => ({
    id, group: OUTLET_GROUP[id] ?? 'platform', covered_from: s.in_window && s.first_date ? (s.first_date > run.window.from ? s.first_date : run.window.from) : null, covered_to: s.last_date ?? null,
  }));
  const reached = (group) => sources.filter((s) => s.group === group && s.covered_from).map((s) => s.covered_from).sort();
  const earliest = (group) => reached(group)[0] ?? null; // the first day any source in the group reaches
  const everySource = (group) => reached(group).at(-1) ?? null; // the first day every source that returned anything reaches
  const none = (group) => sources.filter((s) => s.group === group && !s.covered_from).map((s) => s.id);
  const inbox = readJson(join(PATHS.staging, 'inbox_report.json'));
  return {
    events_from: run.window.from, events_to: run.window.to,
    platform_from: earliest('platform'), platform_all_from: everySource('platform'), rival_from: earliest('rival'), rival_all_from: everySource('rival'),
    not_reached: [...none('platform'), ...none('rival')],
    team_added: (inbox?.loaded?.manual_records ?? 0) > 0 || old?.team_added === true, // stays on once the team has added rows
    sources,
  };
}

/**
 * The Harbor headline is the latest brief's headline, once that brief is approved (PRD §5.7). A rejected brief is
 * skipped, as the site skips it in Summary. A draft latest brief leaves the headline waiting: the site shows "Awaiting approval".
 */
export function headlineFromBriefs(briefs) {
  const latest = briefs.filter((b) => b.status !== 'rejected').sort((a, b) => a.week.localeCompare(b.week)).at(-1);
  const approved = latest?.status === 'approved' && latest.headline_en && latest.headline_zh;
  return {
    headline_en: approved ? latest.headline_en : null,
    headline_zh: approved ? latest.headline_zh : null,
    headline_status: approved ? 'approved' : 'draft',
    headline_approved_by: approved ? latest.approved_by ?? null : null,
  };
}

/** Rows and checksum of every data file, so the site can show what it was built from, plus the headline taken from the latest brief. */
export function rebuildManifest(runDate = taipeiToday()) {
  const old = existsSync(vpath('manifest.json')) ? JSON.parse(readFileSync(vpath('manifest.json'), 'utf8')) : {};
  const files = DATA_FILES.map((name) => {
    const p = vpath(name);
    const text = existsSync(p) ? readFileSync(p, 'utf8') : '';
    const rows = name.endsWith('.csv') ? Papa.parse(text.trim(), { header: true, skipEmptyLines: true }).data.length : (text ? JSON.parse(text).length : 0);
    return { name, rows, checksum: createHash('sha256').update(text).digest('hex').slice(0, 16) };
  });
  const manifest = {
    version: `${runDate.replaceAll('-', '.')}-real`,
    run_date: runDate,
    sample: false,
    ...headlineFromBriefs(existsSync(vpath('watch_briefs.json')) ? JSON.parse(readFileSync(vpath('watch_briefs.json'), 'utf8')) : []),
    coverage: { ...DEFAULT_COVERAGE, ...(coverageFromRuns(old.coverage) ?? old.coverage) },
    files,
    checked_by: files.some((f) => f.rows) ? REVIEWER : null,
  };
  const tmp = `${vpath('manifest.json')}.${process.pid}.tmp`; // temp file, then rename: readers never see half a file
  writeFileSync(tmp, `${JSON.stringify(manifest, null, 2)}\n`);
  renameSync(tmp, vpath('manifest.json'));
  return manifest;
}
