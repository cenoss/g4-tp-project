// Shared by the review scripts: the verified files, and the manifest that describes them.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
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

/** Rows and checksum of every data file, so the site can show what it was built from. Keeps the headline. */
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
    headline_en: old.headline_en ?? null,
    headline_zh: old.headline_zh ?? null,
    coverage: old.coverage ?? DEFAULT_COVERAGE,
    files,
    checked_by: files.some((f) => f.rows) ? REVIEWER : null,
  };
  writeFileSync(vpath('manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}
