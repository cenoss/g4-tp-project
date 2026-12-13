import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  appRatings, arcHeights, c1Model, c1Sentence, chainOf, chained, compactCount, countInRange, coverageItems, firstClause, headlineMove,
  isoWeekOf, nextDir, parseSort, placeLabels, readCoverage, ribbonWeeks, showNetwork, signedPts, sortRows, timeAxis, uncoveredSpans,
  uploadsModel, weekStart, weeksBetween, windowQualifier, youtubeSnapshot, RATING_RANK,
} from './viz.js';

const manifest = {
  run_date: '2026-12-06',
  headline_en: "TVBS's live stream drew views.", headline_zh: 'TVBS直播', headline_status: 'approved',
  coverage: {
    pending_from: '2025-01-01', pending_to: '2026-08-31', platform_from: '2026-09-01', rival_from: '2026-12-03', not_reached: ['nownews'], events_to: '2026-12-05',
    sources: [
      { id: 'google-blog', group: 'platform', covered_from: '2026-09-01', covered_to: '2026-12-04' },
      { id: 'google-blog-tw', group: 'platform', covered_from: '2026-09-02', covered_to: '2026-12-02' },
      { id: 'line-today', group: 'platform', covered_from: '2026-12-04', covered_to: '2026-12-05' },
      { id: 'nownews', group: 'rival', covered_from: null, covered_to: null },
      { id: 'tvbs', group: 'rival', covered_from: '2026-12-03', covered_to: '2026-12-05' },
    ],
  },
};

test('ISO weeks: Monday starts, year boundary, and the weeks of the real briefs', () => {
  assert.equal(isoWeekOf('2026-11-23'), '2026-W48');
  assert.equal(isoWeekOf('2026-11-29'), '2026-W48');
  assert.equal(isoWeekOf('2026-11-30'), '2026-W49');
  assert.equal(isoWeekOf('2026-01-01'), '2026-W01');
  assert.equal(isoWeekOf('2025-12-29'), '2026-W01');
  assert.equal(isoWeekOf('2027-01-01'), '2026-W53');
  assert.equal(weekStart('2026-W48'), '2026-11-23');
  assert.deepEqual(weeksBetween('2026-11-20', '2026-12-02'), ['2026-W47', '2026-W48', '2026-W49']);
  const file = new URL('../../public/data/watch_briefs.json', import.meta.url);
  if (existsSync(file)) {
    for (const b of JSON.parse(readFileSync(file, 'utf8'))) {
      assert.equal(weekStart(b.week), b.period_start, `${b.week} starts on its period_start`);
      assert.equal(isoWeekOf(b.period_end), b.week);
    }
  }
});

test('coverage: per-actor windows, never-reached sources and the pending span', () => {
  const cov = readCoverage(manifest);
  assert.equal(cov.byActor.get('Google').from, '2026-09-01');
  assert.equal(cov.byActor.get('Google').to, '2026-12-04');
  assert.equal(cov.byActor.get('NOWnews').reached, false);
  assert.equal(cov.byActor.get('LINE').from, '2026-12-04');
  assert.equal(readCoverage({ run_date: '2026-12-06' }), null, 'no coverage in the manifest means nothing is hatched');
  assert.deepEqual(uncoveredSpans(null, 'TVBS', '2026-09-01', '2026-12-06'), []);
  assert.deepEqual(uncoveredSpans(cov, 'TVBS', '2026-09-07', '2026-12-06'), [{ from: '2026-09-07', to: '2026-12-02', kind: 'before' }]);
  assert.deepEqual(uncoveredSpans(cov, 'NOWnews', '2026-09-07', '2026-12-06'), [{ from: '2026-09-07', to: '2026-12-06', kind: 'never' }]);
  assert.deepEqual(uncoveredSpans(cov, 'Google', '2026-09-07', '2026-12-06'), [], 'a gap of two days after the last check is not drawn');
  const all = uncoveredSpans(cov, 'Google', '2025-01-01', '2026-12-06');
  assert.deepEqual(all, [{ from: '2025-01-01', to: '2026-08-31', kind: 'pending' }, { from: '2025-01-01', to: '2026-08-31', kind: 'before' }]);
  assert.deepEqual(coverageItems(cov), [
    { actors: ['Google'], from: '2026-09-01' }, { actors: ['TVBS'], from: '2026-12-03' }, { actors: ['LINE'], from: '2026-12-04' }, { actors: ['NOWnews'], never: true },
  ]);
  assert.deepEqual(windowQualifier(cov, '2026-09-07'), [{ group: 'rivals', from: '2026-12-03' }]);
  assert.deepEqual(windowQualifier(cov, '2026-08-01'), [{ group: 'platforms', from: '2026-09-01' }, { group: 'rivals', from: '2026-12-03' }]);
  assert.deepEqual(windowQualifier(null, '2026-08-01'), []);
});

test('time axis: monthly ticks over 90 days (not one), quarterly over 23 months, years on January and the first tick', () => {
  const a = timeAxis('2026-09-07', '2026-12-06', 100, 900);
  assert.deepEqual(a.ticks.map((t) => t.date), ['2026-10-01', '2026-11-01', '2026-12-01']);
  assert.equal(a.ticks[0].year, '2026');
  assert.equal(a.ticks[1].year, null);
  assert.ok(a.weeks.length >= 12, 'Monday marks at 90 days');
  assert.ok(a.x('2026-12-06') > a.x('2026-09-07'));
  assert.equal(Math.round(a.x('2026-09-07')), 100);
  const b = timeAxis('2025-01-01', '2026-12-06', 100, 900);
  assert.deepEqual(b.ticks.map((t) => t.date), ['2025-01-01', '2025-04-01', '2025-07-01', '2025-10-01', '2026-01-01', '2026-04-01', '2026-07-01', '2026-10-01']);
  assert.equal(b.ticks.find((t) => t.date === '2026-01-01').year, '2026');
  assert.equal(b.weeks.length, 0);
});

const ev = (id, date, actor, extra = {}) => ({ event_id: id, event_date: date, actor, signal: 'neutral', relevance: 'low', responds_to: null, checked_by: 'x', ...extra });

test('response chains, arcs and label collisions', () => {
  const events = [ev('A', '2026-09-24', 'Google'), ev('B', '2026-11-16', 'Google', { responds_to: 'A', lag_days: 53 }), ev('C', '2026-12-01', 'Google', { responds_to: 'A', lag_days: 68 }), ev('D', '2026-10-01', 'Meta')];
  const c = chainOf('A', events);
  assert.deepEqual([...c.ids].sort(), ['A', 'B', 'C']);
  assert.equal(chainOf('B', events).answers.event_id, 'A');
  assert.equal(chainOf('D', events).answeredBy.length, 0);
  assert.deepEqual([...chained(events)].sort(), ['A', 'B', 'C']);
  const h = arcHeights([{ id: 'B', source: 'A', lag: 53 }, { id: 'C', source: 'A', lag: 68 }], 30);
  assert.ok(h.get('C') > h.get('B'), 'later answers to one source nest above the earlier one');
  assert.ok(h.get('B') < 30);
  const kept = placeLabels([{ id: 'x', x: 100, y: 10, priority: 53 }, { id: 'y', x: 110, y: 12, priority: 68 }, { id: 'z', x: 300, y: 10, priority: 27 }]);
  assert.deepEqual([...kept].sort(), ['x', 'z'], 'the shorter lag keeps its label when two sit within 28 px');
});

test('range counts show why two presets can match', () => {
  const events = [ev('A', '2026-09-02', 'CNA'), ev('B', '2026-11-16', 'Google'), ev('C', '2026-12-01', 'Google', { checked_by: null })];
  assert.equal(countInRange(events, 'r90', '2026-12-06'), 1);
  assert.equal(countInRange(events, 'r12', '2026-12-06'), 2);
  assert.equal(countInRange(events, 'all', '2026-12-06'), 2);
});

const fig = (id, subject, metric, period, value, extra = {}) => ({ figure_id: id, subject, metric, detail: null, period, value, unit: 'pct', source_name: 's', ...extra });
const figs = [
  fig('F1', 'ETtoday', 'weekly_use_pct', 2024, 36), fig('F2', 'ETtoday', 'weekly_use_pct', 2025, 34), fig('F3', 'ETtoday', 'weekly_use_pct', 2026, 38),
  fig('F4', 'ETtoday', 'trust_pct', 2024, 51), fig('F5', 'ETtoday', 'trust_pct', 2025, 49), fig('F6', 'ETtoday', 'trust_pct', 2026, 46),
  fig('F7', 'TVBS', 'weekly_use_pct', 2025, 31), fig('F8', 'TVBS', 'weekly_use_pct', 2026, 36),
  fig('F9', 'Yahoo News', 'weekly_use_pct', 2026, 40),
];

test('C1: stable order by latest-year use, missing trust stays null, and the computed sentence', () => {
  const m = c1Model(figs);
  assert.deepEqual(m.years, ['2024', '2025', '2026']);
  assert.deepEqual(m.brands.map((b) => b.brand), ['Yahoo News', 'ETtoday', 'TVBS']);
  assert.equal(m.brands[0].trust['2026'], undefined);
  const s = c1Sentence(m, '2026');
  assert.deepEqual([s.use, s.trust, s.useDelta.pts, s.trustDelta.pts, s.useDelta.prev], [38, 46, 4, -3, '2025']);
  assert.equal(signedPts(s.trustDelta.pts), '−3');
  assert.equal(signedPts(4), '+4');
  const first = c1Sentence(m, '2024');
  assert.equal(first.useDelta, null, 'no previous year: no difference is invented');
  assert.equal(c1Sentence(c1Model(figs.filter((f) => f.figure_id !== 'F6')), '2026'), null, 'a missing input drops the sentence');
  assert.equal(c1Sentence(c1Model(figs.filter((f) => f.subject !== 'ETtoday')), '2026'), null);
});

test('uploads: Shorts share is shorts ÷ all, and the run month is partial and labelled', () => {
  const rows = [
    fig('U1', 'TVBS', 'youtube_videos', '2026-11', 5382, { detail: 'all', unit: 'count' }), fig('U2', 'TVBS', 'youtube_videos', '2026-11', 3435, { detail: 'shorts', unit: 'count' }),
    fig('U3', 'TVBS', 'youtube_videos', '2026-12', 849, { detail: 'all', unit: 'count', source_name: 'YouTube Data API v3, uploads playlist, 2026-12-01 to 2026-12-05' }),
    fig('U4', 'TVBS', 'youtube_videos', '2026-12', 534, { detail: 'shorts', unit: 'count' }),
  ];
  const m = uploadsModel(rows, '2026-12-06');
  const [nov, dec] = m.series[0].months;
  assert.equal(nov.share, 63.8);
  assert.equal(nov.partial, false);
  assert.equal(dec.partial, true);
  assert.equal(dec.to, '2026-12-05');
  assert.equal(m.max, 5382);
  assert.equal(uploadsModel([], '2026-12-06').max, 0);
});

test('C3 snapshot, compact counts and app ratings as reported', () => {
  const rows = [
    fig('S1', 'ETtoday', 'youtube_subscribers', '2026-12-05', 836000, { unit: 'count' }), fig('V1', 'ETtoday', 'youtube_views', '2026-12-05', 892402320, { unit: 'count' }),
    fig('S2', 'TVBS', 'youtube_subscribers', '2026-12-05', 3340000, { unit: 'count' }), fig('V2', 'TVBS', 'youtube_views', '2026-12-05', 9537380532, { unit: 'count' }),
  ];
  const snap = youtubeSnapshot(rows);
  assert.deepEqual(snap.rows.map((r) => r.outlet), ['TVBS', 'ETtoday']);
  assert.equal(snap.dates.length, 1);
  assert.deepEqual([compactCount(3340000), compactCount(9537380532), compactCount(892402320), compactCount(836000), compactCount(1108580151)], ['3.34M', '9.54B', '892.4M', '836K', '1.11B']);
  const apps = appRatings([
    fig('A1', 'ETtoday', 'app_rating', '2026-12-05', 3, { detail: 'app_store', unit: 'rating' }), fig('A2', 'ETtoday', 'app_rating', '2026-12-05', 3.730337, { detail: 'google_play', unit: 'rating' }),
    fig('A3', 'NOWnews', 'app_rating', '2026-12-05', 3.4, { detail: 'app_store', unit: 'rating' }),
  ]);
  assert.equal(apps.rows[1].google_play, null, 'a store with no figure is null, not 0');
  assert.equal(apps.date, '2026-12-05');
});

test('alliances: the network needs five named pairs; partner labels come from the summary until a name exists', () => {
  const al = (id, target) => ev(id, '2026-10-01', 'Google', { action_type: 'alliance_partnership', target });
  assert.equal(showNetwork([al('1', 'market'), al('2', 'Other'), al('3', 'LINE')]), false);
  assert.equal(showNetwork(['LINE', 'Meta', 'TVBS', 'SETN', 'YouTube'].map((t, i) => al(String(i), t))), true);
  assert.equal(firstClause('Google and AI Foundation open a Taiwan media AI lab, with 12 partners'), 'Google and AI Foundation open a Taiwan media AI lab');
  assert.ok(firstClause('x'.repeat(10) + ' ' + 'word '.repeat(30)).endsWith('…'));
});

test('ribbon weeks and the headline move', () => {
  const moves = [ev('A', '2026-11-24', 'Google', { signal: 'competition' }), ev('B', '2026-11-25', 'Meta', { signal: 'cooperation' }), ev('C', '2026-12-02', 'TVBS')];
  const weeks = ribbonWeeks(moves, '2026-12-06', [{ week: '2026-W48' }]);
  assert.equal(weeks.length, 13);
  assert.equal(weeks.at(-1).id, '2026-W49');
  assert.equal(weeks.at(0).id, '2026-W37');
  const w48 = weeks.find((w) => w.id === '2026-W48');
  assert.deepEqual(w48.moves.map((e) => e.event_id), ['B', 'A'], 'cooperation stacks before competition');
  assert.ok(w48.brief);
  const byId = new Map(moves.map((e) => [e.event_id, e]));
  const brief = { moves: [{ event_id: 'A' }, { event_id: 'C' }] };
  assert.equal(headlineMove(manifest, brief, byId)?.event_id, 'C', 'the one brief move whose actor the headline names');
  assert.equal(headlineMove({ ...manifest, headline_en: 'Nobody named.', headline_zh: '' }, brief, byId), null);
  assert.equal(headlineMove({ ...manifest, headline_event_id: 'A' }, brief, byId)?.event_id, 'A', 'an explicit id wins');
  assert.equal(headlineMove({ ...manifest, headline_status: 'draft' }, brief, byId), null, 'a draft headline is not annotated');
  assert.equal(headlineMove({ ...manifest, headline_en: 'Google and TVBS moved.' }, { moves: [{ event_id: 'A' }, { event_id: 'C' }] }, new Map([['A', { ...moves[0], actor: 'Google' }], ['C', { ...moves[2], actor: 'TVBS' }]])), null, 'two matches are ambiguous');
});

test('table sorting: three states, nulls last, rating order and the URL form', () => {
  const rows = [{ k: 'b', n: 2, r: 'high' }, { k: 'a', n: null, r: 'low' }, { k: 'c', n: 1, r: 'moderate' }];
  assert.deepEqual(sortRows(rows, { key: 'n' }, 'asc').map((r) => r.k), ['c', 'b', 'a']);
  assert.deepEqual(sortRows(rows, { key: 'n' }, 'desc').map((r) => r.k), ['b', 'c', 'a'], 'null stays last when descending');
  assert.deepEqual(sortRows(rows, { key: 'r', sortValue: (v) => RATING_RANK[v] }, 'asc').map((r) => r.r), ['low', 'moderate', 'high']);
  assert.deepEqual(sortRows(rows, { key: 'k' }, null), rows);
  assert.deepEqual(parseSort('V3.lag_days.desc'), { chart: 'V3', key: 'lag_days', dir: 'desc' });
  assert.equal(parseSort('nonsense'), null);
  assert.deepEqual([null, 'asc', 'desc'].map(nextDir), ['asc', 'desc', null]);
});
