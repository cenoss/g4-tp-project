import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { useDash } from '../lib/dash.js';
import { useWatch } from '../lib/watchContext.jsx';
import { usePanels } from '../panels/context.js';
import { setQuery, useRoute } from '../lib/route.js';
import {
  ACTORS, PLATFORMS, REFERENCE, RIVALS, monitoringFor, outletBoard, suggestedResponse, verdictBoard, verdictFor,
} from '../lib/model.js';
import {
  RATING_RANK, allianceMoves, chained, chainOf, countInRange, headlineMove, isoWeekOf, rangeBounds, readCoverage, showNetwork, timeAxis, weekEnd, weekStart, weeksBetween,
} from '../lib/viz.js';
import { approvedLabel, approversOf } from '../lib/approval.js';
import {
  Alert, Button, ChartCard, DraftTag, EvidenceId, Ids, LegendItem, LinkedText, MonitorTag, Rating, Segmented, SignalLabel, Tag, ToggleButton, VERDICT_ICON, VerdictBadge,
} from '../components/ui.jsx';
import { ObjectLink } from '../components/ObjectLink.jsx';
import { useWidth } from './common.js';
import { TimelineLanes } from './Timeline.jsx';
import { CoverageNote, HatchKey, Readout, ReadoutBody, SignalKey, SignalMark, useHot } from './kit.jsx';
import { Actor, PlatformName } from '../components/PlatformLogo.jsx';

const AXIS = ['insufficient_evidence', 'low', 'moderate', 'high'];
const VERDICT_ORDER = ['partner', 'both', 'rival', 'low_priority', 'none'];

/** Which chart parameters in the URL are valid, and whether any were dropped. */
const oneOf = (value, list, fallback) => (list.includes(value) ? value : fallback);

/** V1 verdict board: cooperation value (x) against competition pressure (y). Regions are named in place; a chip opens its platform. */
export function V1VerdictGrid() {
  const { t, actor, pick } = useI18n();
  const { data, errors } = useDash();
  const { open } = usePanels();
  const wrapRef = useRef(null);
  const [anchor, setAnchor] = useState(null);
  const hotApi = useHot();
  const board = useMemo(() => verdictBoard(data.verdicts ?? []), [data.verdicts]);
  const at = (coop, comp, key) => board.filter((p) => p[key]?.cooperation_value === coop && p[key]?.competition_pressure === comp).sort((a, b) => a.platform.localeCompare(b.platform));
  const rowsY = [...AXIS].reverse(); // high at the top
  const hotP = hotApi.hot ? board.find((p) => p.platform === hotApi.hot.id) : null;
  const hotVerdict = hotP?.current.verdict ?? null;

  // The verdict of every cell, the first cell in reading order that carries each verdict (its region label), and which edges border another region.
  const grid = rowsY.map((comp) => AXIS.map((coop) => verdictFor(coop, comp)));
  const labelAt = {};
  grid.forEach((row, r) => row.forEach((v, c) => { if (!labelAt[v]) labelAt[v] = `${r}:${c}`; }));
  const edges = (r, c) => {
    const v = grid[r][c];
    const differs = (rr, cc) => !grid[rr]?.[cc] || grid[rr][cc] !== v;
    return [differs(r - 1, c) && 'inset 0 1px 0 0 var(--zone-line)', differs(r + 1, c) && 'inset 0 -1px 0 0 var(--zone-line)', differs(r, c - 1) && 'inset 1px 0 0 0 var(--zone-line)', differs(r, c + 1) && 'inset -1px 0 0 0 var(--zone-line)'].filter(Boolean).join(', ');
  };

  const show = (p) => (el) => {
    const w = wrapRef.current?.getBoundingClientRect(), r = el.getBoundingClientRect();
    if (w) setAnchor({ x: r.left - w.left + r.width / 2, y: r.top - w.top });
    hotApi.show(p.platform, 'pointer');
  };

  const groups = [...new Set(board.map((p) => `${p.current.verdict}|${p.current.cooperation_value}|${p.current.competition_pressure}`))].map((k) => {
    const [v, coop, comp] = k.split('|');
    return { v, coop, comp, list: board.filter((p) => p.current.verdict === v && p.current.cooperation_value === coop && p.current.competition_pressure === comp).map((p) => actor(p.platform)) };
  });
  const date = board.map((p) => p.current.rated_date).sort().at(-1);
  const summary = groups.map((g) => t('sumV1', { list: g.list.join(', '), verdict: t(`v_${g.v}`), coop: t(`r_${g.coop}`), comp: t(`r_${g.comp}`), date: board.find((p) => actor(p.platform) === g.list[0])?.current.rated_date ?? date })).join(' ');
  const approvers = [...new Set(board.filter((p) => p.current.status === 'approved').flatMap((p) => approversOf(p.current.approved_by)))];
  const credit = <span className="text-label text-muted">{t('ratedByLine', { date, n: board.length })}{approvers.length ? ` · ${approvedLabel(t, approvers)}` : ''} · {t('positionNote')}</span>;
  const hasPrev = board.some((p) => p.previous && (p.previous.cooperation_value !== p.current.cooperation_value || p.previous.competition_pressure !== p.current.competition_pressure));

  const ChipBody = ({ p }) => {
    const Icon = VERDICT_ICON[p.current.verdict];
    return <><Icon size={12} aria-hidden /><PlatformName name={p.platform} label={actor(p.platform)} /></>;
  };

  return (
    <ChartCard
      id="V1" title={t('V1')} question={t('V1q')} titleAsQuestion plot={false} summary={summary} roleDesc={t('roleGrid')}
      source="verdicts.json" asOf={date} ids={board.flatMap((p) => p.current.evidence_ids)}
      error={errors.verdicts && 'verdicts.json'} empty={!board.length} credit={credit}
      legend={<>
        {['partner', 'both', 'rival', 'low_priority', 'none'].map((v) => <VerdictBadge key={v} verdict={v} size="sm" />)}
        {hasPrev && <span className="legend-item text-muted">{t('previousShown')}</span>}
      </>}
      table={{
        columns: [
          { key: 'platform', label: t('platform'), format: (v, row) => <>{v} <DraftTag status={row.status} /></> },
          { key: 'coop', label: t('cooperation_value'), ratingOrder: true, sortValue: (v) => RATING_RANK[v], format: (v) => t(`r_${v}`) },
          { key: 'comp', label: t('competition_pressure'), ratingOrder: true, sortValue: (v) => RATING_RANK[v], format: (v) => t(`r_${v}`) },
          { key: 'verdict', label: t('verdict'), sortValue: (v) => VERDICT_ORDER.indexOf(v), format: (v) => t(`v_${v}`) },
          { key: 'reason', label: t('summary'), wrap: true, nosort: true, format: (v) => <LinkedText text={v} /> },
          { key: 'date', label: t('date') },
        ],
        rows: board.map((p) => ({ platform: p.platform, status: p.current.status, coop: p.current.cooperation_value, comp: p.current.competition_pressure, verdict: p.current.verdict, reason: pick(p.current, 'reason'), date: p.current.rated_date })),
      }}
    >
      <div ref={wrapRef} className="relative">
        <div className="v1-wrap">
          <div className="v1-ylabel">{t('competition_pressure')} ↑</div>
          <div className="v1-grid">
            {rowsY.map((comp, r) => (
              <Fragment key={comp}>
                <div className="v1-tick y">{t(`r_${comp}`)}</div>
                {AXIS.map((coop, c) => {
                  const v = grid[r][c];
                  const cur = at(coop, comp, 'current');
                  const prev = at(coop, comp, 'previous').filter((p) => !cur.includes(p) && (p.previous.cooperation_value !== p.current.cooperation_value || p.previous.competition_pressure !== p.current.competition_pressure));
                  return (
                    <div key={coop} className={`v1-cell ${v}`} style={{ boxShadow: `${edges(r, c)}${hotVerdict === v ? `${edges(r, c) ? ', ' : ''}inset 0 0 0 2px var(--zone-line)` : ''}` || undefined }} title={t(`vm_${v}`)}>
                      {labelAt[v] === `${r}:${c}` && <span className="v1-zone"><VerdictBadge verdict={v} size="sm" /></span>}
                      {cur.map((p) => (
                        <button
                          key={p.platform} type="button" className={`v1-chip ${v}`} style={{ opacity: hotP && hotP.platform !== p.platform ? 0.45 : 1 }}
                          aria-label={`${actor(p.platform)}: ${t(`v_${v}`)}. ${t('cooperation_value')}: ${t(`r_${p.current.cooperation_value}`)}. ${t('competition_pressure')}: ${t(`r_${p.current.competition_pressure}`)}. ${t('ratedByPeople', { date: p.current.rated_date })}. ${t('openActor', { who: actor(p.platform) })}`}
                          onMouseEnter={(ev) => show(p)(ev.currentTarget)} onMouseLeave={() => hotApi.hide()}
                          onFocus={(ev) => { if (ev.target.matches(':focus-visible')) { show(p)(ev.currentTarget); hotApi.show(p.platform, 'focus'); } }} onBlur={() => hotApi.hide(0)}
                          onKeyDown={(ev) => { if (ev.key === 'Escape') hotApi.clear(); }}
                          onClick={() => open('actor', p.platform)}
                        >
                          <ChipBody p={p} />
                        </button>
                      ))}
                      {prev.map((p) => <span key={`${p.platform}-prev`} className="v1-chip ghost" title={t('previousShown')}><PlatformName name={p.platform} label={actor(p.platform)} /></span>)}
                    </div>
                  );
                })}
              </Fragment>
            ))}
            <div />
            {AXIS.map((coop) => <div key={coop} className="v1-tick x">{t(`r_${coop}`)}</div>)}
          </div>
          <div className="v1-xlabel">{t('cooperation_value')} →</div>
        </div>

        {/* Under 640 px the grid becomes a list grouped by verdict: the same data without a horizontal scroll. */}
        <div className="v1-list">
          {VERDICT_ORDER.filter((v) => board.some((p) => p.current.verdict === v)).map((v) => (
            <section key={v} className="flex flex-col gap-2" aria-label={t(`v_${v}`)}>
              <VerdictBadge verdict={v} size="sm" />
              {board.filter((p) => p.current.verdict === v).map((p) => (
                <button key={p.platform} type="button" className={`v1-chip ${v} h-auto flex-wrap py-2`} onClick={() => open('actor', p.platform)} aria-label={t('openActor', { who: actor(p.platform) })}>
                  <ChipBody p={p} />
                  <Rating label={t('cooperation_value')} value={p.current.cooperation_value} tone="partner" inline showLabel />
                  <Rating label={t('competition_pressure')} value={p.current.competition_pressure} tone="rival" inline showLabel />
                </button>
              ))}
            </section>
          ))}
        </div>

        {hotP && anchor && (
          <Readout at={anchor} width={wrapRef.current?.offsetWidth ?? 600} hotApi={hotApi}>
            <ReadoutBody
              title={<PlatformName name={hotP.platform} label={actor(hotP.platform)} />}
              values={[
                <VerdictBadge key="v" verdict={hotP.current.verdict} size="sm" />,
                <Rating key="c" label={t('cooperation_value')} value={hotP.current.cooperation_value} tone="partner" inline showLabel />,
                <Rating key="p" label={t('competition_pressure')} value={hotP.current.competition_pressure} tone="rival" inline showLabel />,
              ]}
              status={[hotP.current.status === 'draft' ? t('draftTag') : null, `${t('ratedByPeople', { date: hotP.current.rated_date })} · ${t('notSetByTool')}`, t('evidenceRecordsN', { n: hotP.current.evidence_ids.length })]}
            />
          </Readout>
        )}
      </div>
      {board.some((p) => p.mismatch) && <Alert>{t('integrity')}</Alert>}
    </ChartCard>
  );
}

/** V1b: the rating rounds, one column per round, so a change is read at the round where it happened. Never a line. */
export function V1bRatingLedger() {
  const { t, actor, pick } = useI18n();
  const { data, errors } = useDash();
  const board = useMemo(() => verdictBoard(data.verdicts ?? []), [data.verdicts]);
  const dates = [...new Set(board.flatMap((p) => p.history.map((h) => h.rated_date)))].sort();
  const rounds = board.reduce((n, p) => Math.max(n, p.history.length), 0);
  const cell = (p, date) => {
    const h = p.history.find((r) => r.rated_date === date);
    if (!h) return <span className="text-muted">—</span>;
    const prev = p.history[p.history.indexOf(h) - 1];
    const changed = prev && prev.verdict !== h.verdict;
    return (
      <div className={`flex flex-col gap-1 ${changed ? 'ps-2 border-s-2 border-ink' : ''}`}>
        <VerdictBadge verdict={h.verdict} size="sm" />
        <Rating label={t('cooperation_value')} value={h.cooperation_value} tone="partner" inline showLabel />
        <Rating label={t('competition_pressure')} value={h.competition_pressure} tone="rival" inline showLabel />
        {changed && <span className="text-label font-semibold text-ink">{t('changedLabel')}</span>}
      </div>
    );
  };
  const date = board.map((p) => p.current.rated_date).sort().at(-1);
  return (
    <ChartCard
      id="V1b" title={t('V1b')} question={t('V1bq')} plot={false} roleDesc={t('roleTable')}
      source="verdicts.json" asOf={date} error={errors.verdicts && 'verdicts.json'} empty={!board.length}
      summary={t('sumV1b', { n: board.length, r: rounds })}
      credit={<span className="text-label text-muted">{t('ratedByLine', { date, n: board.length })}</span>}
      table={{
        columns: [
          { key: 'platform', label: t('platform') }, { key: 'date', label: t('date') },
          { key: 'coop', label: t('cooperation_value'), ratingOrder: true, sortValue: (v) => RATING_RANK[v], format: (v) => t(`r_${v}`) },
          { key: 'comp', label: t('competition_pressure'), ratingOrder: true, sortValue: (v) => RATING_RANK[v], format: (v) => t(`r_${v}`) },
          { key: 'verdict', label: t('verdict'), sortValue: (v) => VERDICT_ORDER.indexOf(v), format: (v) => t(`v_${v}`) },
          { key: 'status', label: t('weekStatus'), format: (v) => (v === 'draft' ? t('draft') : t('approved')) },
        ],
        rows: board.flatMap((p) => p.history.map((h) => ({ platform: p.platform, date: h.rated_date, coop: h.cooperation_value, comp: h.competition_pressure, verdict: h.verdict, status: h.status }))),
      }}
    >
      <div className="table-wrap" tabIndex={0} role="region" aria-label={t('V1b')}>
        <table className="data">
          <thead>
            <tr>
              <th scope="col">{t('platform')}</th>
              {dates.map((d) => (
                <th key={d} scope="col"><span className="tnum">{d}</span> <DraftTag status={board.find((p) => p.history.some((h) => h.rated_date === d))?.history.find((h) => h.rated_date === d)?.status} block /></th>
              ))}
            </tr>
          </thead>
          <tbody>
            {board.map((p) => (
              <tr key={p.platform}>
                <th scope="row"><Actor name={p.platform} /></th>
                {dates.map((d) => <td key={d}>{cell(p, d)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rounds < 2 && <p className="text-meta text-muted mt-3">{t('oneRoundNote')}</p>}
    </ChartCard>
  );
}

/** V2: 2×2 competitor matrix (market commonality × resource similarity) with the rival profile table. */
export function V2CompetitorMatrix() {
  const { t, actor, detail } = useI18n();
  const { data, errors, manifest } = useDash();
  const { open } = usePanels();
  const board = useMemo(() => outletBoard(data.outlets ?? []), [data.outlets]);
  const cov = useMemo(() => readCoverage(manifest), [manifest]);
  const rivals = board.filter((o) => !o.self);
  const quad = (q) => rivals.filter((o) => monitoringFor(o.current.market_commonality, o.current.resource_similarity) === q);
  const unrated = rivals.filter((o) => !monitoringFor(o.current.market_commonality, o.current.resource_similarity));
  const dims = ['audience_brand', 'content', 'channels', 'technology', 'finances_partners'];
  const runDate = manifest?.run_date ?? data.events?.map((e) => e.event_date).sort().at(-1);
  const recorded = (outlet) => (data.events ?? []).filter((e) => e.actor === outlet && e.checked_by).length;
  const priority = rivals.filter((o) => monitoringFor(o.current.market_commonality, o.current.resource_similarity) === 'priority').map((o) => actor(o.outlet));

  const Tile = ({ o }) => (
    <div className="card-tile flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2"><strong><Actor name={o.outlet} /></strong><DraftTag status={o.current.status} /></div>
      <span className="text-label text-muted">{t('market_commonality')}: {t(`r_${o.current.market_commonality}`)} · {t('resource_similarity')}: {t(`r_${o.current.resource_similarity}`)}</span>
      <Rating label={t('likelyToRespond')} value={o.current.response_likelihood} />
      {detail && <span className="text-label text-muted">{t('awareness')} {t(`r_${o.current.awareness}`)} · {t('motivation')} {t(`r_${o.current.motivation}`)} · {t('capability')} {t(`r_${o.current.capability}`)}</span>}
      {o.mismatch && <Alert>{t('integrityOutlet')}</Alert>}
    </div>
  );
  // An empty quadrant is one line, so the populated one has room; the frame (axes and names) stays legible.
  const Quad = ({ q }) => {
    const list = quad(q);
    return (
      <div className={`v2-quad ${q}${list.length ? '' : ' empty'}`}>
        <div className="flex flex-wrap items-center gap-2"><MonitorTag value={q} />{list.length ? <span className="text-label text-muted">{t(`mm_${q}`)}</span> : <span className="text-label text-muted">{t('noneRated')}</span>}</div>
        {list.map((o) => <Tile key={o.outlet} o={o} />)}
      </div>
    );
  };

  // Activity: how many verified moves are recorded, and since when the collection looked. NOWnews: not collected, never 0.
  const activity = (o) => {
    const w = cov?.byActor.get(o.outlet);
    if (cov && w && !w.reached) return <span className="text-muted">{t('notCollected')}</span>;
    const n = recorded(o.outlet);
    const days = w?.from && runDate ? Math.round((Date.parse(runDate) - Date.parse(w.from)) / 864e5) : null;
    const short = days != null && days < 30;
    return (
      <div className="flex flex-col items-end gap-0.5">
        <button type="button" className={`btn-link text-right tnum ${short ? 'text-muted' : ''}`} onClick={() => open('actor', o.outlet)}>{t('seeWhichMoves', { n })}</button>
        {w?.from && <span className="text-label text-muted">{t('collectedSince', { date: w.from })}</span>}
        {short && <span className="text-label text-muted">{t('tooShortWindow')}</span>}
      </div>
    );
  };
  const rivalFrom = cov?.rivalFrom;
  const caption = cov ? t('coverageCaption', { date: rivalFrom ?? '—', list: cov.notReached.length ? cov.notReached.map(actor).join(', ') : '—' }) : null;
  const summary = t('sumV2', { list: priority.length ? priority.join(', ') : '—', unrated: unrated.length ? unrated.map((o) => actor(o.outlet)).join(', ') : '—' });

  return (
    <ChartCard
      id="V2" title={t('V2')} question={t('V2q')} roleDesc={t('roleMatrix')} summary={summary}
      source="outlets.json · figures.csv · events.json" asOf={rivals.map((o) => o.current.rated_date).sort().at(-1)}
      ids={rivals.flatMap((o) => o.current.evidence_ids)}
      error={errors.outlets && 'outlets.json'} empty={!rivals.length} plot={false}
      note={t('moderateReadsHigh')} credit={<span className="text-label text-muted">{t('ratedByLine2', { date: rivals.map((o) => o.current.rated_date).sort().at(-1) })}</span>}
      coverage={<CoverageNote cov={cov} />}
    >
      <div className="v2-grid">
        <div className="v2-matrix lg:col-span-5">
          <div className="v2-ylabel">{t('resource_similarity')} ↑</div>
          <div className="v2-cells">
            <Quad q="potential" /><Quad q="priority" />
            <Quad q="routine" /><Quad q="differentiation" />
          </div>
          <div className="v2-xlabel"><span>{t('r_low')}</span><span>{t('market_commonality')} →</span><span>{t('r_high')} / {t('r_moderate')}</span></div>
          {unrated.length > 0 && (
            <ul className="list-none m-0 p-0 text-meta text-muted col-start-2 flex flex-col gap-1">
              {unrated.map((o) => (
                <li key={o.outlet} className="flex flex-wrap items-center gap-1.5">
                  <MonitorTag value={null} /> <Actor name={o.outlet} /> · {t('insufficientBoth')}{cov?.notReached.includes(o.outlet) ? ` · ${t('sourcesNotReached')}` : ''}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="v2-profile min-w-0 lg:col-span-7">
          <h3 className="subhead">{t('profileTitle')}</h3>
          <p className="text-meta text-muted desc">{t('profileSub')}</p>
          <div className="table-wrap" tabIndex={0} role="region" aria-label={t('profileTitle')}>
            <table className="data">
              <thead>
                <tr><th scope="col" />{board.map((o) => <th key={o.outlet} scope="col" className={o.self ? 'bg-surface-2' : ''}><Actor name={o.outlet} /> <DraftTag status={o.current.status} block /></th>)}</tr>
              </thead>
              <tbody>
                {dims.map((d) => (
                  <tr key={d}>
                    <th scope="row">{t(`dim_${d}`)}</th>
                    {board.map((o) => {
                      const c = o.current.profile[d];
                      return <td key={o.outlet} className={`wrap ${o.self ? 'bg-surface-2' : ''}`}><CellText c={c} /><Ids ids={c.ids} max={3} /></td>;
                    })}
                  </tr>
                ))}
                <tr>
                  <th scope="row">{t('activity')}<div className="text-label text-muted">{cov ? t('activitySubNew') : t('activitySub')}</div></th>
                  {board.map((o) => <td key={o.outlet} className={`num ${o.self ? 'bg-surface-2' : ''}`}>{activity(o)}</td>)}
                </tr>
              </tbody>
            </table>
          </div>
          {caption && <p className="text-label text-muted mt-2">{caption}</p>}
        </div>
      </div>
    </ChartCard>
  );
}

function CellText({ c }) {
  const { lang } = useI18n();
  return <span>{c[lang] ?? c.en}</span>;
}

/** V3: swim lanes, one per actor. Range, chain, response status, week and evidence highlight live in the URL. */
export function V3Timeline() {
  const { t, lang, pick, actor, detail } = useI18n();
  const { data, errors, manifest } = useDash();
  const { watch, latestBrief } = useWatch();
  const route = useRoute();
  const q = route.query;
  const bannerRef = useRef(null);
  const cov = useMemo(() => readCoverage(manifest), [manifest]);

  const end = manifest?.run_date ?? (data.events ?? []).map((e) => e.event_date).sort().at(-1) ?? '2026-12-31';
  const verified = useMemo(() => (data.events ?? []).filter((e) => e.checked_by), [data.events]);
  const board = useMemo(() => verdictBoard(data.verdicts ?? []), [data.verdicts]);
  const outlets = useMemo(() => outletBoard(data.outlets ?? []), [data.outlets]);

  // URL state, each value checked; anything invalid is dropped and the card says so.
  let ignored = false;
  const pick1 = (key, list, fallback) => { const v = q.get(key); if (v && !list.includes(v)) ignored = true; return oneOf(v, list, fallback); };
  const rangeWanted = pick1('range', ['r90', 'r12', 'all'], 'r90');
  const chain = pick1('v3chain', ['1'], null) === '1';
  const resp = pick1('v3resp', ['chosen', 'suggested', 'none'], 'all');
  const annotate = pick1('v3ann', ['0'], '1') !== '0';
  const weeks = useMemo(() => [...new Set([...verified.map((e) => isoWeekOf(e.event_date)), ...(data.watch_briefs ?? []).map((b) => b.week)])].sort(), [verified, data.watch_briefs]);
  const wkRaw = q.get('wk');
  const wk = wkRaw && weeks.includes(wkRaw) ? wkRaw : null;
  if (wkRaw && !wk) ignored = true;
  const evRaw = q.get('ev');
  const evRec = evRaw ? (board.find((p) => p.platform === evRaw)?.current ?? outlets.find((o) => o.outlet === evRaw && !o.self)?.current ?? null) : null;
  if (evRaw && !evRec) ignored = true;
  const evActor = evRec ? evRaw : null;

  const outside = wk && (weekEnd(wk) < rangeBounds(rangeWanted, end).start || weekStart(wk) > end);
  const range = outside ? 'all' : rangeWanted;
  const { start } = rangeBounds(range, end);

  const inRange = useMemo(() => verified.filter((e) => e.event_date >= start && e.event_date <= end), [verified, start, end]);
  const chainIds = useMemo(() => chained(inRange), [inRange]);
  const events = useMemo(() => inRange.filter((e) => (!chain || chainIds.has(e.event_id)) && (resp === 'all' || watch.kindOf(e) === (resp === 'none' ? 'other' : resp))), [inRange, chain, chainIds, resp, watch]);

  // Highlight sets: a week (context stays, others dim) or the moves a rating cites. Filters remove; highlights dim.
  const evCited = evRec ? evRec.evidence_ids : [];
  const evMoveIds = new Set(evCited.filter((id) => id.startsWith('EV-')));
  const evFigIds = evCited.filter((id) => id.startsWith('FIG-'));
  const evMissing = [...evMoveIds].filter((id) => !watch.eventById.has(id)).length;
  const related = useMemo(() => {
    if (evActor) return new Set(events.filter((e) => evMoveIds.has(e.event_id)).map((e) => e.event_id));
    if (wk) return new Set(events.filter((e) => isoWeekOf(e.event_date) === wk).map((e) => e.event_id));
    return null;
  }, [events, evActor, wk]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (evActor) bannerRef.current?.focus({ preventScroll: true }); }, [evActor]);

  const set = (patch) => setQuery(patch);
  const stepWeek = (dir) => {
    const i = wk ? weeks.indexOf(wk) : weeks.length;
    const next = weeks[i + dir];
    if (next) { set({ wk: next, ev: null }); setNote(t('weekMovesN', { week: next, n: verified.filter((e) => isoWeekOf(e.event_date) === next).length })); }
  };
  const [note, setNote] = useState('');
  const [live, setLive] = useState('');
  useEffect(() => {
    const id = setTimeout(() => setLive(t('activeFilters', { n: events.length, total: inRange.length })), 300);
    return () => clearTimeout(id);
  }, [events.length, inRange.length, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  const answeredN = new Set(events.filter((e) => e.responds_to && events.some((x) => x.event_id === e.responds_to)).map((e) => e.responds_to)).size;
  const chosenN = events.filter((e) => watch.chosen.has(e.event_id)).length;
  const actorsN = new Set(events.map((e) => e.actor)).size;
  const dates = events.map((e) => e.event_date).sort();
  const summary = [
    t('sumV3', { n: events.length, from: dates[0] ?? start, to: dates.at(-1) ?? end, k: actorsN, m: answeredN, c: chosenN }),
    cov?.rivalFrom ? t('sumV3Cov', { date: cov.rivalFrom }) : '',
    wk ? t('weekHighlighted', { week: wk, n: related?.size ?? 0 }) : '',
    annotate && (data.watch_briefs ?? []).length ? t('sumV3Ann', { n: (data.watch_briefs ?? []).filter((b) => b.period_end >= start).length }) : '',
  ].filter(Boolean).join(' ');

  const headlineId = headlineMove(manifest, latestBrief, watch.eventById, lang)?.event_id ?? null;
  const triggerIds = useMemo(() => new Set((latestBrief?.triggers_fired ?? []).flatMap((f) => String(f.detail ?? '').match(/EV-\d{8}-\d{3}/g) ?? [])), [latestBrief]);
  const counts = { r90: countInRange(verified, 'r90', end), r12: countInRange(verified, 'r12', end), all: countInRange(verified, 'all', end) };
  const respLine = (e) => {
    const c = watch.chosen.get(e.event_id);
    if (c) return `${t('chosenInBrief', { week: c.week })}: ${t(`resp_${c.response}`)}`;
    if (e.actor !== 'ETtoday' && watch.kindOf(e) === 'suggested') return `${t('suggestedNotAssessed')}: ${t(`resp_${suggestedResponse(e, data.verdicts)}`)}`;
    return '—';
  };
  const byId = new Map(events.map((e) => [e.event_id, e]));

  return (
    <ChartCard
      id="V3" title={t('V3')} question={t('V3q')} plot={false} roleDesc={t('roleTimeline')} keys summary={summary} ignored={ignored}
      source="events.json" asOf={events.map((e) => e.event_date).sort().at(-1)}
      error={errors.events && 'events.json'} empty={!verified.length}
      coverage={<CoverageNote cov={cov} />}
      controls={(
        <Segmented
          size="sm" label={t('range')} value={range} onChange={(v) => set({ range: v === 'r90' ? null : v })}
          options={[{ value: 'r90', label: t('presetCount', { label: t('range90'), n: counts.r90 }) }, { value: 'r12', label: t('presetCount', { label: t('last12'), n: counts.r12 }) }, { value: 'all', label: t('presetCount', { label: t('allTime'), n: counts.all }) }]}
        />
      )}
      toolbar={(
        <>
          <Segmented size="sm" label={t('chainFilter')} value={chain ? 'chain' : 'all'} onChange={(v) => set({ v3chain: v === 'chain' ? '1' : null })} options={[{ value: 'all', label: t('allMoves') }, { value: 'chain', label: t('movesWithAnswers') }]} />
          <Segmented
            size="sm" label={t('responseFilter')} value={resp} onChange={(v) => set({ v3resp: v === 'all' ? null : v })}
            options={[{ value: 'all', label: t('rf_all') }, { value: 'chosen', label: t('respChosenFilter') }, { value: 'suggested', label: t('respSuggestedFilter') }, { value: 'none', label: t('respNeither') }]}
          />
          <div className="inline-flex items-center gap-1" role="group" aria-label={t('weekStepper')}>
            <div className="week-pager">
              <Button variant="ghost" iconOnly size="sm" onClick={() => stepWeek(-1)} disabled={wk ? weeks.indexOf(wk) <= 0 : !weeks.length} aria-label={t('prevWeek')} title={t('prevWeek')}><ChevronLeft size={16} aria-hidden /></Button>
              <span className="px-2 text-meta font-semibold tnum min-w-[7rem] text-center inline-flex items-center justify-center">{wk ?? t('allWeeks')}</span>
              <Button variant="ghost" iconOnly size="sm" onClick={() => stepWeek(1)} disabled={!wk || weeks.indexOf(wk) >= weeks.length - 1} aria-label={t('nextWeek')} title={t('nextWeek')}><ChevronRight size={16} aria-hidden /></Button>
            </div>
            {wk && <Button variant="ghost" size="sm" onClick={() => set({ wk: null })}>{t('allWeeks')}</Button>}
          </div>
          <ToggleButton pressed={annotate} onClick={() => set({ v3ann: annotate ? '0' : null })}>{t('annotations')}</ToggleButton>
          <span className="tnum text-meta text-ink-2">{t('activeFilters', { n: events.length, total: inRange.length })}</span>
        </>
      )}
      legend={<>
        {['cooperation', 'competition', 'both', 'neutral'].map((s) => <SignalKey key={s} signal={s}>{t(`s_${s}`)}</SignalKey>)}
        <span className="legend-item text-muted">{t('lanesNote')}</span>
        {cov && <HatchKey>{t('keyNotCollected')}</HatchKey>}
        {annotate && <span className="legend-item text-muted">{t('annKey')}</span>}
      </>}
      table={{
        columns: [
          { key: 'event_date', label: t('date') },
          { key: 'actor', label: t('actor'), format: (v) => <Actor name={v} /> },
          { key: 'target', label: t('target'), format: (v) => <Actor name={v} /> },
          { key: 'action_type', label: t('type'), format: (v) => t(`at_${v}`) },
          { key: 'signal', label: t('signal'), format: (v) => t(`s_${v}`) },
          { key: 'relevance', label: t('relevance'), ratingOrder: true, sortValue: (v) => RATING_RANK[v], format: (v) => t(`r_${v}`) },
          { key: 'responds_to', label: t('respondsTo'), format: (v) => (v ? (detail ? v : <Actor name={byId.get(v)?.actor ?? watch.eventById.get(v)?.actor} />) : '—') },
          { key: 'lag_days', label: t('lag'), num: true, format: (v) => v ?? '—' },
          { key: 'response', label: t('respondTitle'), wrap: true, nosort: true, format: (v) => v },
          { key: 'summary', label: t('summary'), wrap: true, nosort: true, format: (_, r) => pick(r, 'summary') },
        ],
        rows: [...events].reverse().map((e) => ({ ...e, response: respLine(e) })),
      }}
    >
      {evActor && (
        <div className="v3-banner" ref={bannerRef} tabIndex={-1} role="region" aria-label={t('evidenceTrail')}>
          <span>{t('evidenceBanner', { n: evMoveIds.size, who: actor(evActor), date: evRec.rated_date })}</span>
          <span className="inline-flex flex-wrap items-center gap-x-1.5">
            {evFigIds.length ? <>{t('figuresCitedLabel')} {evFigIds.slice(0, 6).map((id, i) => <Fragment key={id}>{i > 0 && ' · '}<EvidenceId id={id} /></Fragment>)}{evFigIds.length > 6 && ` +${evFigIds.length - 6}`}</> : t('figuresCitedNone')}
          </span>
          {evMissing > 0 && <span className="text-muted">{t('citedMissing', { n: evMissing })}</span>}
          <Button size="sm" variant="ghost" onClick={() => set({ ev: null })}>{t('clearHighlight')}</Button>
        </div>
      )}
      {outside && <p className="text-label text-muted mb-2">{t('rangeSwitchedAll')}</p>}
      <TimelineLanes
        events={events} start={start} end={end} cov={cov} related={related} relatedLabel={evActor ? t('citedFor', { who: actor(evActor) }) : null}
        weekHi={wk} annotate={annotate} headlineId={headlineId} triggerIds={triggerIds} briefs={data.watch_briefs ?? []}
      />
      <div className="sr-only" role="status" aria-live="polite">{live}{note ? ` ${note}` : ''}</div>
    </ChartCard>
  );
}

const GROUP_OF = (a) => (a === 'ETtoday' ? 'ettoday' : PLATFORMS.includes(a) ? 'platform' : RIVALS.includes(a) ? 'rival' : REFERENCE.includes(a) ? 'reference' : 'other');

/**
 * V4: the dated list of every alliance move, whatever its target. A network view returns only when five or more records
 * name a partner on both ends, because fewer edges would be a diagram of almost nothing.
 */
export function V4AllianceMap() {
  const { t, pick, actor, detail } = useI18n();
  const { data, errors, tokens: tk, manifest } = useDash();
  const { open } = usePanels();
  const [ref, width] = useWidth();
  const cov = useMemo(() => readCoverage(manifest), [manifest]);
  const alliances = useMemo(() => allianceMoves(data.events), [data.events]);
  const options = (data.recommendations ?? []).filter((r) => r.status === 'approved' && r.lever === 'players');
  const network = showNetwork(alliances);
  const end = manifest?.run_date ?? alliances.at(-1)?.event_date;
  const start = cov?.eventsTo ? (manifest.coverage.events_from ?? alliances[0]?.event_date) : alliances[0]?.event_date;
  const axis = useMemo(() => (alliances.length ? timeAxis(start, end, 12, Math.max(100, width - 12)) : null), [alliances.length, start, end, width]);
  const partner = (e) => (e.target && e.target !== 'market' ? actor(e.target) : t('partnerNotNamed'));
  const summary = alliances.length ? t('sumV4', { n: alliances.length, from: alliances[0].event_date, to: alliances.at(-1).event_date, k: new Set(alliances.map((e) => e.actor)).size }) : '';

  return (
    <ChartCard
      id="V4" title={t('V4')} question={t('V4q')} plot={false} roleDesc={t('roleList')} summary={summary}
      source="events.json · recommendations.json" asOf={alliances.map((e) => e.event_date).sort().at(-1)}
      ids={alliances.map((e) => e.event_id)}
      error={errors.events && 'events.json'} empty={!alliances.length} coverage={<CoverageNote cov={cov} />}
      legend={<>{['cooperation', 'competition', 'both', 'neutral'].map((s) => <SignalKey key={s} signal={s}>{t(`s_${s}`)}</SignalKey>)}</>}
      note={t('alliancesNote2')}
      table={{
        columns: [
          { key: 'event_date', label: t('date') },
          { key: 'actor', label: t('actor'), format: (v) => <Actor name={v} /> },
          { key: 'partner', label: t('partners') },
          { key: 'signal', label: t('signal'), format: (v) => t(`s_${v}`) },
          { key: 'summary', label: t('summary'), wrap: true, nosort: true, format: (_, r) => pick(r, 'summary') },
        ],
        rows: [...alliances].reverse().map((e) => ({ ...e, partner: partner(e) })),
      }}
    >
      {network ? <AllianceNetwork alliances={alliances} tk={tk} /> : (
        <>
          <div ref={ref} className="w-full" aria-hidden>
            {axis && (
              <svg width={width} height={62}>
                <line x1={12} x2={width - 12} y1={34} y2={34} stroke={tk.axis} />
                {axis.ticks.map((tick) => (
                  <g key={tick.date}>
                    <line x1={tick.x} x2={tick.x} y1={28} y2={40} stroke={tk.grid} />
                    <text x={tick.x} y={56} fontSize={11} fill={tk.muted} textAnchor={tick.x < 40 ? 'start' : 'middle'}>{tick.date.slice(0, 7)}</text>
                  </g>
                ))}
                {alliances.map((e) => (
                  <g key={e.event_id} style={{ cursor: 'pointer' }} onClick={() => open('move', e.event_id, { list: alliances.map((a) => a.event_id) })}>
                    <circle cx={axis.x(e.event_date)} cy={34} r={12} fill="transparent" />
                    <SignalMark signal={e.signal} x={axis.x(e.event_date)} y={34} size={e.relevance === 'high' ? 11 : 8} high={e.relevance === 'high'} tk={tk} />
                    <title>{`${e.event_date} · ${actor(e.actor)}`}</title>
                  </g>
                ))}
              </svg>
            )}
          </div>
          <ol className="list-none m-0 mt-2 p-0 flex flex-col" aria-label={t('V4')}>
            {[...alliances].reverse().map((e) => (
              <li key={e.event_id} className="grid gap-x-4 gap-y-1 py-3 border-t border-rule first:border-t-0 sm:grid-cols-[88px_minmax(0,1fr)]">
                <span className="text-meta text-muted tnum">{e.event_date}</span>
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <strong><Actor name={e.actor} /></strong>
                    <span className="text-meta text-ink-2">{t('partnerLabel')}: {partner(e)}</span>
                    <SignalLabel value={e.signal} />
                    {detail && <span className="mono text-muted text-label">{e.event_id}</span>}
                  </div>
                  <ObjectLink kind="move" id={e.event_id} list={alliances.map((a) => a.event_id)} className="text-body">{pick(e, 'summary')}</ObjectLink>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
      <div className="mt-4">
        <h3 className="subhead">{t('possiblePartners')}</h3>
        {options.length === 0 ? <p className="text-meta text-muted">{t('noneYet')}</p> : (
          <ul className="list-none m-0 p-0 flex flex-col gap-2 text-meta">
            {options.map((r) => (
              <li key={r.rec_id} className="flex flex-wrap items-center gap-2">
                <Tag variant="strong">{r.player === 'all' ? t('allPlayers') : <Actor name={r.player} />}</Tag>
                <ObjectLink kind="card" id={r.rec_id}>{pick(r, 'action')}</ObjectLink>
                {detail && <span className="mono text-muted">{r.rec_id}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </ChartCard>
  );
}

/** Network of named partner pairs, shown only from five records up. Every node is the same size; edge width is the number of records. */
function AllianceNetwork({ alliances, tk }) {
  const { t, actor } = useI18n();
  const [ref, width] = useWidth();
  const pairs = new Map();
  for (const e of alliances.filter((x) => x.target && x.target !== 'market' && x.target !== 'Other')) {
    const key = [e.actor, e.target].sort().join('|');
    pairs.set(key, [...(pairs.get(key) ?? []), e]);
  }
  const nodes = ACTORS.filter((a) => [...pairs.keys()].some((k) => k.split('|').includes(a)));
  const H = 340, cx0 = width / 2, cy0 = H / 2, R = Math.min(width, H) / 2 - 56;
  const pos = Object.fromEntries(nodes.map((n, i) => [n, [cx0 + R * Math.cos((2 * Math.PI * i) / nodes.length - Math.PI / 2), cy0 + R * Math.sin((2 * Math.PI * i) / nodes.length - Math.PI / 2)]]));
  const wOf = (n) => (n >= 3 ? 4.5 : n === 2 ? 3 : 1.5);
  return (
    <div ref={ref} className="w-full" role="group" aria-label={t('V4')}>
      <svg width={width} height={H} aria-hidden>
        {[...pairs.entries()].map(([key, list]) => {
          const [a, b] = key.split('|');
          return <line key={key} x1={pos[a][0]} y1={pos[a][1]} x2={pos[b][0]} y2={pos[b][1]} stroke={tk['ink-2']} strokeWidth={wOf(list.length)} strokeOpacity={0.6} strokeLinecap="round" />;
        })}
        {nodes.map((n) => (
          <g key={n}>
            <circle cx={pos[n][0]} cy={pos[n][1]} r={14} fill={tk.surface} stroke={n === 'ETtoday' ? tk.ink : tk.muted} strokeWidth={n === 'ETtoday' ? 3 : 1.5} />
            <text x={pos[n][0]} y={pos[n][1] + 30} fontSize={11.5} fontWeight={600} fill={tk.ink} textAnchor="middle" paintOrder="stroke" stroke={tk.surface} strokeWidth={4}>{actor(n)}</text>
          </g>
        ))}
      </svg>
      <p className="text-label text-muted">{t('edgeWidthNote')}</p>
    </div>
  );
}
