import { Fragment, useMemo, useRef, useState } from 'react';
import { useI18n } from '../lib/i18n.jsx';
import { useDash } from '../lib/dash.js';
import { usePanels } from '../panels/context.js';
import { monitoringFor, outletBoard, verdictBoard, verdictFor } from '../lib/model.js';
import { RATING_RANK, readCoverage } from '../lib/viz.js';
import { approvedLabel, approversOf } from '../lib/approval.js';
import { Alert, ChartCard, DraftTag, Ids, LinkedText, MonitorTag, Rating, VERDICT_ICON, VerdictBadge } from '../components/ui.jsx';
import { CoverageNote, Readout, ReadoutBody, useHot } from './kit.jsx';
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
