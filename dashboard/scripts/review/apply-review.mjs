// npm run apply-review : moves rows marked ok = y from staging into the verified data (public/data), signed
// "Peter" with today's date; logs rows marked n and drops them from staging. Rows left blank stay for next time.
// Nothing unreviewed reaches public/data. All checks run before anything is written.
import { ACTORS, RELEVANCE, SIGNALS, daysBetween } from '../../src/lib/model.js';
import { VALIDATORS } from '../../src/lib/schema.js';
import { EVENT_COLUMNS, FIGURE_COLUMNS } from '../collect/config.mjs';
import { file, readCsv, writeCsv } from '../collect/stage.mjs';
import { REVIEW_COLUMNS } from './build-review.mjs';
import { REVIEWER, rebuildManifest, readEvents, readFigures, taipeiToday, writeEvents, writeFigures } from './lib.mjs';

const today = taipeiToday();
const review = readCsv(file('review.csv'));
if (!review.length) { console.log('review.csv is empty or missing: nothing to apply. Run npm run review first.'); process.exit(0); }

// ok: y or yes, n or no (any case), or empty. Anything else stops the run before anything is written.
const ANSWER = { y: 'y', yes: 'y', n: 'n', no: 'n' };
const decision = (r) => ANSWER[(r.ok ?? '').trim().toLowerCase()] ?? '';
const odd = review.filter((r) => (r.ok ?? '').trim() && !decision(r));
if (odd.length) {
  console.error(`The ok column may hold only y, yes, n, no or nothing. Fix: ${odd.map((r) => `${r.id} ("${r.ok}")`).join(', ')}`);
  process.exit(1);
}

// fix_actor, fix_signal, fix_relevance replace the agent's value for that event. Each is checked against the PRD §2.6 lists.
const FIXES = [['fix_actor', 'actor', ACTORS], ['fix_signal', 'signal', SIGNALS], ['fix_relevance', 'relevance', RELEVANCE]];
const fixesOf = (r) => Object.fromEntries(FIXES.map(([col, field, list]) => {
  const raw = (r[col] ?? '').trim();
  return [field, raw && (list.find((v) => v.toLowerCase() === raw.toLowerCase()) ?? null)];
}).filter(([, v]) => v !== ''));
// fix_responds_to: the event_id of the earlier move this one answers. Whether that event exists and is earlier is checked below.
const EVENT_ID = /^EV-\d{8}-\d{3}$/;
const badFix = review.flatMap((r) => {
  const raw = (r.fix_responds_to ?? '').trim();
  if (!raw) return [];
  if (r.kind !== 'event') return [`${r.id}: fix_responds_to only applies to events`];
  return EVENT_ID.test(raw) && raw !== r.id ? [] : [`${r.id}: fix_responds_to "${raw}" must be another event_id such as EV-20261023-001`];
}).concat(review.flatMap((r) => FIXES.flatMap(([col, , list]) => {
  const raw = (r[col] ?? '').trim();
  if (!raw) return [];
  if (r.kind !== 'event') return [`${r.id}: ${col} only applies to events`];
  return list.some((v) => v.toLowerCase() === raw.toLowerCase()) ? [] : [`${r.id}: ${col} "${raw}" is not one of ${list.join(', ')}`];
})));
if (badFix.length) {
  console.error('Nothing was applied. Fix these first:');
  for (const p of badFix) console.error(`  - ${p}`);
  process.exit(1);
}

const stagedEvents = new Map(readCsv(file('events.csv')).map((e) => [e.event_id, e]));
const stagedFigures = new Map(readCsv(file('figures.csv')).map((f) => [f.figure_id, f]));
const verifiedEvents = readEvents();
const verifiedFigures = readFigures();
const knownEvents = new Map(verifiedEvents.map((e) => [e.event_id, e]));
const yes = review.filter((r) => decision(r) === 'y');
const no = review.filter((r) => decision(r) === 'n');
const problems = [];

// Events: the verified form carries lag_days, the days to the earlier move it answers (PRD §4.4).
const newEvents = [];
const changes = new Map(); // what the reviewer's fix_ values changed, for the log
for (const r of yes.filter((x) => x.kind === 'event')) {
  const e = stagedEvents.get(r.id);
  if (!e) { problems.push(`${r.id}: not in staging (already applied?)`); continue; }
  if (knownEvents.has(e.event_id)) { problems.push(`${r.id}: already verified`); continue; }
  const fix = fixesOf(r);
  const answers = (r.fix_responds_to ?? '').trim();
  if (answers) fix.responds_to = answers;
  changes.set(`event:${r.id}`, Object.entries(fix).filter(([k, v]) => (e[k] ?? '') !== v).map(([k, v]) => `${k}: ${e[k] || 'none'} -> ${v}`).join('; '));
  newEvents.push({
    event_id: e.event_id, event_date: e.event_date, actor: fix.actor ?? e.actor, target: e.target || 'market',
    action_type: e.action_type, signal: fix.signal ?? e.signal, relevance: fix.relevance ?? e.relevance, responds_to: fix.responds_to ?? (e.responds_to || null), lag_days: null,
    summary_en: e.summary_en, summary_zh: e.summary_zh,
    source_name: e.source_name, source_url: e.source_url, source_tier: Number(e.source_tier),
    checked_by: REVIEWER, checked_date: today,
  });
}
const allEvents = new Map([...verifiedEvents, ...newEvents].map((e) => [e.event_id, e]));
for (const e of newEvents) {
  if (!e.responds_to) continue;
  const earlier = allEvents.get(e.responds_to);
  if (!earlier) problems.push(`${e.event_id}: answers ${e.responds_to}, which is not verified yet. Approve that one first, or clear responds_to.`);
  else if (earlier.event_date > e.event_date) problems.push(`${e.event_id}: answers ${e.responds_to}, which is dated later (${earlier.event_date})`);
  else e.lag_days = daysBetween(earlier.event_date, e.event_date);
}

const newFigures = [];
for (const r of yes.filter((x) => x.kind === 'figure')) {
  const f = stagedFigures.get(r.id);
  if (!f) { problems.push(`${r.id}: not in staging (already applied?)`); continue; }
  if (verifiedFigures.some((v) => v.figure_id === f.figure_id)) { problems.push(`${r.id}: already verified`); continue; }
  newFigures.push({ ...f, value: Number(f.value), source_tier: Number(f.source_tier), checked_by: REVIEWER, checked_date: today });
}

// The site's own checks: a row it would reject must not be published.
try {
  VALIDATORS['events.json']([...verifiedEvents, ...newEvents]);
  VALIDATORS['figures.csv']([...verifiedFigures.map((f) => ({ ...f, value: Number(f.value), period: f.period })), ...newFigures].map((f) => ({ ...f, value: Number(f.value) })));
} catch (e) { problems.push(`schema: ${e.message}`); }

if (problems.length) {
  console.error('Nothing was applied. Fix these first:');
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}

// Write: verified data, then staging, then the review list and the log.
writeEvents([...verifiedEvents, ...newEvents].sort((a, b) => a.event_date.localeCompare(b.event_date) || a.event_id.localeCompare(b.event_id)));
writeFigures([...verifiedFigures, ...newFigures]);
const done = new Set([...yes, ...no].map((r) => `${r.kind}:${r.id}`));
writeCsv(file('events.csv'), EVENT_COLUMNS, [...stagedEvents.values()].filter((e) => !done.has(`event:${e.event_id}`)));
writeCsv(file('figures.csv'), FIGURE_COLUMNS, [...stagedFigures.values()].filter((f) => !done.has(`figure:${f.figure_id}`)));
writeCsv(file('review.csv'), REVIEW_COLUMNS, review.filter((r) => !done.has(`${r.kind}:${r.id}`)));
// event_date, actor and action_type are the staged values (before any fix_), so a reloaded manual row can be matched to its decision.
const LOG = ['decided_date', 'decision', 'kind', 'id', 'source_url', 'event_date', 'actor', 'action_type', 'note', 'changes', 'decided_by'];
const old = readCsv(file('review_log.csv'));
const pick = (e) => ({ event_date: e?.event_date, actor: e?.actor, action_type: e?.action_type });
writeCsv(file('review_log.csv'), LOG, [...old, ...[...yes, ...no].map((r) => ({ decided_date: today, decision: decision(r), kind: r.kind, id: r.id, source_url: r.source_url, ...(r.kind === 'event' ? pick(stagedEvents.get(r.id)) : {}), note: r.note, changes: changes.get(`${r.kind}:${r.id}`) ?? '', decided_by: REVIEWER }))]);
const manifest = rebuildManifest(today);

console.log(`Applied: ${newEvents.length} events and ${newFigures.length} figures verified by ${REVIEWER} on ${today}.`);
console.log(`Rejected and logged: ${no.length}. Still waiting for a decision: ${review.length - done.size}.`);
console.log(`public/data now holds ${manifest.files.map((f) => `${f.name} ${f.rows}`).join(', ')}.`);
