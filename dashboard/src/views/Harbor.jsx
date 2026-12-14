import { useEffect, useMemo } from 'react';
import { useI18n } from '../lib/i18n.jsx';
import { useDash } from '../lib/dash.js';
import { buildHash, navigate, setQuery, useRoute } from '../lib/route.js';
import { verdictBoard } from '../lib/model.js';
import { readCoverage, windowQualifier, withoutEvidenceIds } from '../lib/viz.js';
import { WeekRibbon } from '../charts/WeekRibbon.jsx';
import { Card, Disclaimer, DraftTag, Header, Tag } from '../components/ui.jsx';
import { useTracking } from '../lib/tracking.jsx';
import { useWatch } from '../lib/watchContext.jsx';
import { anyApprovedByOne } from '../lib/approval.js';
import { headlineIsStale } from '../lib/reviewRules.js';
import { NO_FILTERS, filterMoves, filtersToQuery, readFilters } from './harbor/watch.js';
import { WatchTower } from './harbor/WatchTower.jsx';
import { RadioSatellite } from './harbor/RadioSatellite.jsx';
import { HowVerdict, Transponder } from './harbor/Transponder.jsx';
import { SinceLastVisit } from './harbor/SinceLastVisit.jsx';

/**
 * Harbor: the dashboard home page, the PRD §5.5 one-page executive brief, and interactive: focus a platform to narrow the
 * Watch Tower and Radio Satellite to it, filter the Watch Tower (all in the URL), open any move or card in the drawer,
 * and mark moves read and cards followed up (kept in this browser only).
 */
export default function Harbor() {
  const { t } = useI18n();
  const { data, manifest } = useDash();
  const { watch, latestBrief } = useWatch();
  const tracking = useTracking();
  const route = useRoute();
  const board = useMemo(() => verdictBoard(data.verdicts ?? []), [data.verdicts]);

  const { player, filters, ignored } = useMemo(() => readFilters(route.query), [route.query]);
  const setFilters = (f) => setQuery(filtersToQuery(player, f));
  const setPlayer = (p) => setQuery(filtersToQuery(p, filters));
  const shown = filterMoves(watch, { player, filters, reviewed: tracking.reviewed, isNew: tracking.isNew });
  const inReview = board.filter((p) => p.current.status === 'draft').length;

  // Remember which action cards this visit has shown, so the next visit can tell which are new.
  const recIds = (data.recommendations ?? []).map((r) => r.rec_id).join(',');
  useEffect(() => { if (recIds) tracking.recordSeen(recIds.split(',')); }, [recIds]); // eslint-disable-line react-hooks/exhaustive-deps

  // Old deep links: #/harbor/move-X, rec-X and verdict-X become panel / focus state.
  const { section } = route;
  useEffect(() => {
    if (!section) return;
    const old = [['move-', (id) => ({ open: `move:${id}` })], ['rec-', (id) => ({ open: `card:${id}` })], ['verdict-', (id) => ({ actor: id })]]
      .find(([prefix]) => section.startsWith(prefix));
    if (!old) return;
    const q = new URLSearchParams(route.query);
    for (const [k, v] of Object.entries(old[1](section.slice(old[0].length)))) q.set(k, v);
    navigate(buildHash('harbor', null, q), { replace: true });
  }, [section]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <Header
        level={1} title={t('navHarbor')} sub={t('harborSub')} desc={t('briefSub')}
        meta={<SinceLastVisit watch={watch} tracking={tracking} briefs={data.watch_briefs} />}
      />

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)] gap-4 items-stretch">
        <Headline brief={latestBrief} />
        <Kpis watch={watch} board={board} recs={data.recommendations} filters={filters} setFilters={setFilters} />
      </div>

      <WeekRibbon weekFilter={filters.week} onWeek={(w) => { setFilters({ ...filters, week: w }); if (w) document.getElementById('watch')?.scrollIntoView({ block: 'start' }); }} />

      <div className="max-lg:order-1"><Transponder board={board} inReview={inReview} player={player} onFocus={setPlayer} /></div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-6 items-start">
        <div className="min-w-0 max-lg:order-2">
          <WatchTower watch={watch} shown={shown} filters={filters} setFilters={setFilters} player={player} setPlayer={setPlayer} ignored={ignored} tracking={tracking} />
        </div>
        <div className="min-w-0 max-lg:order-1 lg:sticky lg:top-[72px]">
          <RadioSatellite board={board} player={player} />
        </div>
      </div>

      <div className="max-lg:order-2"><HowVerdict /></div>

      <div className="max-lg:order-2 flex flex-col gap-2">
        {anyApprovedByOne(data, manifest) && <Disclaimer first>{t('oneReviewerNote')}</Disclaimer>}
        <Disclaimer first={!anyApprovedByOne(data, manifest)}>{t('outsideView')}</Disclaimer>
      </div>
    </>
  );
}

/** Four counts from the data already on the page; nothing here is estimated. The first two narrow the Watch Tower. */
function Kpis({ watch, board, recs, filters, setFilters }) {
  const { t } = useI18n();
  const { manifest } = useDash();
  const cov = useMemo(() => readCoverage(manifest), [manifest]);
  // Which source groups start after the 90-day window does: the count is a count of what was collected, and says so.
  const qualifier = windowQualifier(cov, watch.start);
  const rated = board.filter((p) => p.current.verdict !== 'none').length;
  const highCount = watch.moves.filter((e) => e.relevance === 'high').length;
  const items = [
    { k: 'kpiMoves', v: watch.moves.length, go: () => { setFilters(NO_FILTERS); document.getElementById('watch')?.scrollIntoView({ block: 'start' }); } },
    { k: 'kpiHigh', v: highCount, go: () => { setFilters({ ...NO_FILTERS, highOnly: true }); document.getElementById('watch')?.scrollIntoView({ block: 'start' }); } },
    { k: 'kpiAwaiting', v: recs ? recs.filter((r) => r.status === 'draft').length : '—', go: () => document.getElementById('actions')?.scrollIntoView({ block: 'start' }) },
    { k: 'kpiRated', v: board.length ? t('xOfY', { x: rated, y: board.length }) : '—', pips: board.length ? [rated, board.length] : null, go: () => document.getElementById('platforms')?.scrollIntoView({ block: 'start' }) },
  ];
  return (
    <dl className="kpi-grid" aria-label={t('kpiLabel')}>
      {items.map((it) => (
        <div key={it.k} className="kpi is-link">
          <dt>
            <button type="button" onClick={it.go}>{t(it.k)}</button>
            {it.k === 'kpiMoves' && qualifier.length > 0 && <span className="kpi-note">{t('kpiMovesQualifier', { list: qualifier.map((q) => t('covGroupFrom', { group: t(`covGroup_${q.group}`), date: q.from })).join('; ') })}</span>}
          </dt>
          <dd>
            {it.v}
            {it.pips && <span className="kpi-pips" aria-hidden>{Array.from({ length: it.pips[1] }, (_, i) => <i key={i} className={i < it.pips[0] ? 'on' : ''} />)}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** The latest weekly brief's headline, once two members (or one, tonight) have approved that brief; the manifest carries it. */
function Headline({ brief }) {
  const { t, pick, detail } = useI18n();
  const { manifest } = useDash();
  // A headline waiting for sign-off is not published; manifests without a review state (the sample) show theirs.
  // A headline from a brief older than the last full week is not shown: the published files do not change as days pass.
  const published = (manifest?.headline_status ?? 'approved') === 'approved' && (manifest?.sample || !headlineIsStale(brief?.week));
  const sentence = published ? withoutEvidenceIds(pick(manifest, 'headline')) : null;
  return (
    <section className="headline md flex flex-col gap-3" aria-labelledby="headline">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-label text-muted">
        <span>{t('headline')}</span>
        {brief && <><span aria-hidden>·</span><span className="tnum">{brief.week}</span></>}
        {manifest?.run_date && <><span aria-hidden>·</span><span className="tnum">{manifest.run_date}</span></>}
        <DraftTag status={published ? manifest?.headline_status : 'draft'} />
      </div>
      {sentence ? <h2 id="headline">{sentence}</h2> : <h2 id="headline" className="pending">{t('headlinePending')}</h2>}
      <p className="text-meta text-muted">{t('question')}</p>
      {detail && <p className="text-label text-muted">{t('version')}: <span className="mono">{manifest?.version ?? '—'}</span></p>}
    </section>
  );
}
