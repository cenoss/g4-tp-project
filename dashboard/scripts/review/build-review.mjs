// npm run review : lists the staged rows that are ready for a person to check, in data_staging/review.csv.
// Ready means: an event the Evidence Analyst has tagged (action type, signal, relevance, both summaries), or any figure.
// Rows already in review.csv keep every value the reviewer entered (ok, note, fix_*); only new rows are added.
import { PATHS } from '../collect/config.mjs';
import { file, readCsv, writeCsv } from '../collect/stage.mjs';
import { rebuildManifest } from './lib.mjs';

// ok, note and the four fix_ columns are the reviewer's: a rebuild never changes them (fix_ values only apply to events).
export const REVIEW_COLUMNS = ['kind', 'id', 'date', 'who', 'what', 'detail', 'source_name', 'source_url', 'source_tier', 'ok', 'note', 'fix_actor', 'fix_signal', 'fix_relevance', 'fix_responds_to'];
export const REVIEWER_COLUMNS = ['ok', 'note', 'fix_actor', 'fix_signal', 'fix_relevance', 'fix_responds_to'];
const tagged = (e) => ['action_type', 'signal', 'relevance', 'summary_zh', 'summary_en'].every((k) => e[k]);

export function buildReview() {
  const previous = new Map(readCsv(file('review.csv')).map((r) => [`${r.kind}:${r.id}`, r]));
  const events = readCsv(file('events.csv'));
  const figures = readCsv(file('figures.csv'));
  const rows = [
    ...events.filter(tagged).map((e) => ({
      kind: 'event', id: e.event_id, date: e.event_date, who: e.target ? `${e.actor} → ${e.target}` : e.actor,
      what: e.summary_en, detail: `${e.action_type} · ${e.signal} · ${e.relevance}${e.responds_to ? ` · answers ${e.responds_to}` : ''}`,
      source_name: e.source_name, source_url: e.source_url, source_tier: e.source_tier,
    })),
    ...figures.map((f) => ({
      kind: 'figure', id: f.figure_id, date: f.period, who: f.subject,
      what: `${f.value} ${f.unit}`, detail: `${f.metric}${f.detail ? ` · ${f.detail}` : ''}`,
      source_name: f.source_name, source_url: f.source_url, source_tier: f.source_tier,
    })),
  ].map((r) => ({ ...r, ...Object.fromEntries(REVIEWER_COLUMNS.map((c) => [c, previous.get(`${r.kind}:${r.id}`)?.[c] ?? ''])) }));
  writeCsv(file('review.csv'), REVIEW_COLUMNS, rows);
  return { ready: rows.length, untagged: events.length - events.filter(tagged).length };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { ready, untagged } = buildReview();
  rebuildManifest(); // the site's "Events loaded" line follows what the collection runs actually reached
  console.log(`review.csv: ${ready} rows ready for review${untagged ? `; ${untagged} staged events are not tagged yet and are left out` : ''}.`);
  console.log(`Fill the ok column with y or n (note is free text), then run: npm run apply-review   (${PATHS.staging}/review.csv)`);
}
