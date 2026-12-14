// npm run load-inbox : reads whatever is in data_inbox/ and stages it (never public/data).
// A missing folder or file is reported, never an error: the run always finishes.
//   <folder>/figures.csv  : figure rows (PRD §2.6 columns subject, metric, detail, period, value, unit, source_name, source_url, source_tier)
//   <folder>/events.csv   : event rows (event_date, actor, target, summary_zh, summary_en, source_name, source_url, source_tier, …)
//   manual_records.csv    : event rows from reviewers, the §2.6 event columns plus submitted_by
//   any other file        : a source document for the Evidence Analyst; listed in data_staging/inbox_files.json
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { ACTORS, ACTION_TYPES, RELEVANCE, SIGNALS } from '../../src/lib/model.js';
import { EVENTS_FROM, EVENTS_TO, PATHS } from './config.mjs';
import { file, makeLogger, openStaging, readCsv, readVerified } from './stage.mjs';

// What each folder is for, and the files a team member puts there (README.md in data_inbox says the same).
export const FOLDERS = {
  mops: { files: ['figures.csv', 'events.csv'], note: 'EMI (2614) annual reports 2024-2025 and MOPS disclosures; Gamania (6180) for NOWnews' },
  ncc_survey: { files: ['figures.csv'], note: 'NCC Communications Market Survey (fields still to be confirmed)' },
  reuters_dnr: { files: ['figures.csv'], note: 'Reuters Institute Digital News Report, Taiwan, 2024-2026' },
  legislative_yuan: { files: ['events.csv'], note: 'Bargaining bill progress' },
  ncc_decisions: { files: ['events.csv'], note: 'NCC media decisions' },
  fair_trade_commission: { files: ['events.csv'], note: 'Merger and competition rulings' },
  company_registration: { files: ['figures.csv'], note: 'Registered capital of NOWnews, TVBS and SETN (fields still to be confirmed)' },
};
const GOVERNMENT = new Set(['legislative_yuan', 'ncc_decisions', 'fair_trade_commission']);
const FIGURE_METRICS = ['weekly_use_pct', 'trust_pct', 'news_use_pct', 'traffic_share_pct', 'youtube_subscribers', 'youtube_views', 'app_rating', 'revenue_ntd_m', 'capital_ntd_m'];
const FIGURE_UNITS = ['pct', 'count', 'rating', 'ntd_m'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const URL_OK = /^https?:\/\/\S+$/;
const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
const log = makeLogger(today, { agent: 'inbox-loader' }).for('inbox');
const staging = openStaging();
const report = { loaded: {}, missing: [], rejected: 0, rejected_rows: [], already_staged: [], already_verified: [], rejected_in_review: [], rejected_at_tagging: [], documents: [] };

// A row with the same source_url, event_date, actor and action_type as one already staged (or verified) is not staged again.
// Tomorrow's manual_records.csv repeats earlier rows, so this is what keeps a reload from doubling them.
const eventKey = (url, date, actor, action) => [url, date, actor, action ?? ''].join('|');
const stagedKeys = new Set(readCsv(file('events.csv')).map((e) => eventKey(e.source_url, e.event_date, e.actor, e.action_type)));
// Rows the Evidence Analyst rejected while tagging are not sent to it again on a reload.
const rejectedKeys = new Set(readCsv(file('tag_rejected.csv')).map((e) => [e.source_url, e.event_date, e.actor].join('|')));
// Decisions already made in review (review_log.csv): a reloaded manual row that matches one is not staged again.
const logged = readCsv(file('review_log.csv')).filter((r) => r.kind === 'event' && r.event_date && r.actor);
const loggedKeys = (decision) => new Set(logged.filter((r) => r.decision === decision).map((r) => eventKey(r.source_url, r.event_date, r.actor, r.action_type)));
const rejectedInReview = loggedKeys('n');
const approvedInReview = loggedKeys('y');
const verifiedKeys = new Set(readVerified('events.json').map((e) => eventKey(e.source_url, e.event_date, e.actor, e.action_type)));

function checkEvent(r, folder) {
  const bad = [];
  if (!DATE.test(r.event_date ?? '')) bad.push('event_date');
  else if (r.event_date < EVENTS_FROM || r.event_date > EVENTS_TO) bad.push(`event_date outside ${EVENTS_FROM}..${EVENTS_TO} (kept for a later batch)`);
  const actor = r.actor || (GOVERNMENT.has(folder) ? 'Government' : '');
  if (!ACTORS.includes(actor)) bad.push('actor');
  if (!URL_OK.test(r.source_url ?? '')) bad.push('source_url');
  if (![1, 2, 3].includes(Number(r.source_tier))) bad.push('source_tier');
  if (!r.source_name) bad.push('source_name');
  if (!r.summary_zh && !r.summary_en && !r.title) bad.push('summary or title');
  if (folder === null && !r.submitted_by) bad.push('submitted_by');
  for (const [k, list] of [['action_type', ACTION_TYPES], ['signal', SIGNALS], ['relevance', RELEVANCE]]) if (r[k] && !list.includes(r[k])) bad.push(k);
  return bad;
}

function loadEvents(path, folder) {
  const rows = readCsv(path);
  let n = 0;
  for (const [i, r] of rows.entries()) {
    const bad = checkEvent(r, folder);
    const where = `${relative(PATHS.inbox, path)} row ${i + 2}`;
    if (bad.length) { report.rejected++; report.rejected_rows.push({ row: where, source_url: r.source_url, reason: bad.join(', ') }); log('rejected_row', `${where}: ${bad.join(', ')}`); continue; }
    const actor = r.actor || 'Government';
    const key = eventKey(r.source_url, r.event_date, actor, r.action_type);
    if (stagedKeys.has(key)) { report.already_staged.push({ row: where, source_url: r.source_url }); log('already_staged', `${where}: ${r.source_url}`, 'skipped', 'Already staged'); continue; }
    if (rejectedInReview.has(key)) { report.rejected_in_review.push({ row: where, source_url: r.source_url }); log('rejected_in_review', `${where}: ${r.source_url}`, 'skipped', 'Already rejected in review'); continue; }
    if (approvedInReview.has(key)) { report.already_verified.push({ row: where, source_url: r.source_url }); log('already_verified', `${where}: ${r.source_url}`, 'skipped', 'Already verified'); continue; }
    if (rejectedKeys.has([r.source_url, r.event_date, actor].join('|'))) { report.rejected_at_tagging.push({ row: where, source_url: r.source_url }); log('rejected_at_tagging', `${where}: rejected by the Evidence Analyst earlier; not sent again`, 'skipped', 'Not staged'); continue; }
    if (verifiedKeys.has(key)) { report.already_verified.push({ row: where, source_url: r.source_url }); log('already_verified', `${where}: ${r.source_url}`, 'skipped', 'Already verified'); continue; }
    const out = staging.addEvent({
      date: r.event_date, actor, target: r.target ?? '', title: r.summary_en || r.summary_zh || r.title, excerpt: '',
      url: r.source_url, sourceName: r.source_name, tier: Number(r.source_tier), topics: [], mentions: [], queries: [],
      manual: true, sourceId: folder ?? 'manual', submittedBy: r.submitted_by ?? '',
    }, Object.fromEntries(['action_type', 'signal', 'relevance', 'responds_to', 'summary_zh', 'summary_en'].filter((k) => r[k]).map((k) => [k, r[k]])));
    if (out === 'added') { n++; stagedKeys.add(key); }
  }
  return n;
}

function loadFigures(path, folder) {
  let n = 0;
  for (const [i, r] of readCsv(path).entries()) {
    const bad = [];
    if (!r.subject) bad.push('subject');
    if (!FIGURE_METRICS.includes(r.metric)) bad.push('metric');
    if (!/^\d{4}(-\d{2}){0,2}$/.test(r.period ?? '') || Number(r.period.slice(0, 4)) < 2024 || Number(r.period.slice(0, 4)) > 2026) bad.push('period (2024-2026)');
    if (r.value === '' || r.value == null || !Number.isFinite(Number(r.value))) bad.push('value');
    if (!FIGURE_UNITS.includes(r.unit)) bad.push('unit');
    if (!URL_OK.test(r.source_url ?? '')) bad.push('source_url');
    if (!r.source_name) bad.push('source_name');
    if (![1, 2, 3].includes(Number(r.source_tier))) bad.push('source_tier');
    if (bad.length) { report.rejected++; report.rejected_rows.push({ row: `${folder}/figures.csv row ${i + 2}`, source_url: r.source_url, reason: bad.join(', ') }); log('rejected_row', `${folder}/figures.csv row ${i + 2}: ${bad.join(', ')}`); continue; }
    const out = staging.addFigure({ subject: r.subject, metric: r.metric, detail: r.detail ?? '', period: r.period, value: Number(r.value), unit: r.unit, source_name: r.source_name, source_url: r.source_url, source_tier: Number(r.source_tier) });
    if (out === 'added') n++;
    else report.already_staged.push({ row: `${folder}/figures.csv row ${i + 2}`, source_url: r.source_url });
  }
  return n;
}

for (const [folder, spec] of Object.entries(FOLDERS)) {
  const dir = join(PATHS.inbox, folder);
  if (!existsSync(dir)) { report.missing.push(`${folder}/ (folder)`); continue; }
  const present = readdirSync(dir).filter((f) => !f.startsWith('.') && f !== 'README.md');
  for (const want of spec.files) if (!present.includes(want)) report.missing.push(`${folder}/${want}`);
  if (!present.length) continue;
  let staged = 0;
  if (present.includes('figures.csv')) staged += loadFigures(join(dir, 'figures.csv'), folder);
  if (present.includes('events.csv')) staged += loadEvents(join(dir, 'events.csv'), folder);
  report.loaded[folder] = staged;
  for (const f of present.filter((x) => !['figures.csv', 'events.csv'].includes(x))) {
    const p = join(dir, f);
    if (!statSync(p).isFile()) continue;
    report.documents.push({ folder, file: f, bytes: statSync(p).size, sha256: createHash('sha256').update(readFileSync(p)).digest('hex').slice(0, 16) });
  }
}

const manual = join(PATHS.inbox, 'manual_records.csv');
if (!existsSync(manual)) report.missing.push('manual_records.csv');
else {
  const rows = readCsv(manual);
  // submitted_by stays with the row's candidate details, so the reviewer sees who supplied it.
  const n = rows.length ? loadEvents(manual, null) : 0;
  report.loaded.manual_records = n;
}

staging.save();
writeFileSync(file('inbox_report.json'), `${JSON.stringify({ loaded: report.loaded, missing: report.missing, rejected: report.rejected, rejected_rows: report.rejected_rows, already_staged: report.already_staged, already_verified: report.already_verified, rejected_in_review: report.rejected_in_review, rejected_at_tagging: report.rejected_at_tagging }, null, 2)}\n`);
writeFileSync(file('inbox_files.json'), `${JSON.stringify(report.documents, null, 2)}\n`);
console.log('Inbox loaded:');
for (const [k, n] of Object.entries(report.loaded)) console.log(`  ${k.padEnd(24)} ${n} staged`);
console.log(`  source documents listed for the Evidence Analyst: ${report.documents.length}`);
console.log(report.missing.length ? `Missing (not an error): ${report.missing.join(', ')}` : 'Nothing missing.');
for (const [label, list] of [['already staged', report.already_staged], ['already verified', report.already_verified], ['already rejected in review', report.rejected_in_review], ['rejected at tagging earlier', report.rejected_at_tagging]]) {
  if (list.length) console.log(`Skipped, ${label}: ${list.length}\n${list.map((x) => `    ${x.row}  ${x.source_url}`).join('\n')}`);
}
if (report.rejected) console.log(`Rejected rows: ${report.rejected}\n${report.rejected_rows.map((x) => `    ${x.row}  ${x.reason}`).join('\n')}`);
