import { Fragment, useMemo, useState } from 'react';
import { useI18n } from '../lib/i18n.jsx';
import { useDash } from '../lib/dash.js';
import {
  ACTORS, PLATFORMS, REFERENCE, RIVALS, activityByQuarter, monitoringFor, outletBoard, responsesTo, verdictBoard, verdictFor,
} from '../lib/model.js';
import { Alert, ChartCard, DraftTag, Ids, LegendItem, LinkedText, MonitorTag, Rating, SignalTag, VerdictBadge } from '../components/ui.jsx';
import { useWidth } from './common.js';
import { TimelineLanes } from './Timeline.jsx';
import { ReviewList } from '../review/slots.jsx';
import { Actor, PlatformLogo, PlatformName, hasLogo } from '../components/PlatformLogo.jsx';

const AXIS = ['insufficient_evidence', 'low', 'moderate', 'high'];

/** V1 — cooperation value (x) against competition pressure (y); each cell carries the verdict it implies. */
export function V1VerdictGrid() {
  const { t, pick } = useI18n();
  const { data, errors } = useDash();
  const board = useMemo(() => verdictBoard(data.verdicts ?? []), [data.verdicts]);
  const at = (coop, comp, key) => board.filter((p) => p[key]?.cooperation_value === coop && p[key]?.competition_pressure === comp);
  const rowsY = [...AXIS].reverse(); // high at the top

  return (
    <ChartCard
      id="V1" title={t('V1')} question={t('V1q')}
      source="verdicts.json" asOf={board.map((p) => p.current.rated_date).sort().at(-1)}
      ids={board.flatMap((p) => p.current.evidence_ids)}
      error={errors.verdicts && 'verdicts.json'} empty={!board.length} height={null}
      legend={<>
        {['partner', 'both', 'rival', 'low_priority', 'none'].map((v) => <VerdictBadge key={v} verdict={v} size="sm" />)}
        <span className="legend-item muted">{t('previousShown')}</span>
      </>}
      table={{
        columns: [
          { key: 'platform', label: t('platform'), format: (v, row) => <>{v} <DraftTag status={row.status} /></> },
          { key: 'coop', label: t('cooperation_value'), format: (v) => t(`r_${v}`) },
          { key: 'comp', label: t('competition_pressure'), format: (v) => t(`r_${v}`) },
          { key: 'verdict', label: t('verdict'), format: (v) => t(`v_${v}`) },
          { key: 'reason', label: t('summary'), wrap: true, format: (v) => <LinkedText text={v} /> },
          { key: 'date', label: t('date') },
        ],
        rows: board.map((p) => ({ platform: p.platform, status: p.current.status, coop: p.current.cooperation_value, comp: p.current.competition_pressure, verdict: p.current.verdict, reason: pick(p.current, 'reason'), date: p.current.rated_date })),
      }}
    >
      <div className="v1-wrap" role="img" aria-label={`${t('V1')}. ${board.map((p) => `${p.platform}: ${t(`v_${p.current.verdict}`)}`).join('; ')}`}>
        <div className="v1-ylabel">{t('competition_pressure')} ↑</div>
        <div className="v1-grid">
          {rowsY.map((comp) => (
            <Fragment key={comp}>
              <div className="v1-tick y">{t(`r_${comp}`)}</div>
              {AXIS.map((coop) => {
                const v = verdictFor(coop, comp);
                const cur = at(coop, comp, 'current');
                const prev = at(coop, comp, 'previous').filter((p) => !cur.includes(p) && (p.previous.cooperation_value !== p.current.cooperation_value || p.previous.competition_pressure !== p.current.competition_pressure));
                return (
                  <div key={coop} className={`v1-cell ${v}`} title={t(`v_${v}`)}>
                    {cur.map((p) => <span key={p.platform} className={`v1-chip ${v}`}><PlatformName name={p.platform} /></span>)}
                    {prev.map((p) => <span key={`${p.platform}-prev`} className="v1-chip ghost"><PlatformName name={p.platform} /></span>)}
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
      {board.some((p) => p.mismatch) && <Alert>{t('integrity')}</Alert>}
      <ReviewList items={board.map((p) => ({ id: `verdict:${p.platform}:${p.current.rated_date}`, label: <PlatformName name={p.platform} />, record: p.current }))} />
    </ChartCard>
  );
}

/** V2 — 2×2 competitor matrix (market commonality × resource similarity) with the rival profile table. */
export function V2CompetitorMatrix() {
  const { t, pick, detail } = useI18n();
  const { data, errors } = useDash();
  const board = useMemo(() => outletBoard(data.outlets ?? []), [data.outlets]);
  const rivals = board.filter((o) => !o.self);
  const quad = (q) => rivals.filter((o) => monitoringFor(o.current.market_commonality, o.current.resource_similarity) === q);
  const unrated = rivals.filter((o) => !monitoringFor(o.current.market_commonality, o.current.resource_similarity));
  const dims = ['audience_brand', 'content', 'channels', 'technology', 'finances_partners'];
  const runDate = data.events?.map((e) => e.event_date).sort().at(-1);
  const lastQuarters = (() => {
    if (!runDate) return [];
    let y = Number(runDate.slice(0, 4));
    let q = Math.ceil(Number(runDate.slice(5, 7)) / 3);
    const out = [];
    for (let i = 0; i < 4; i++) { out.unshift(`${y}-Q${q}`); q -= 1; if (q === 0) { q = 4; y -= 1; } }
    return out;
  })();
  const activity = (o) => {
    const m = activityByQuarter(data.events, o);
    return lastQuarters.reduce((s, q) => s + (m.get(q) ?? 0), 0);
  };

  const Tile = ({ o }) => (
    <div className="v2-tile">
      <div className="rival-top"><strong><Actor name={o.outlet} /></strong><DraftTag status={o.current.status} /></div>
      <span className="muted small">{t('market_commonality')}: {t(`r_${o.current.market_commonality}`)} · {t('resource_similarity')}: {t(`r_${o.current.resource_similarity}`)}</span>
      <Rating label={t('likelyToRespond')} value={o.current.response_likelihood} />
      {detail && <span className="muted small">{t('awareness')} {t(`r_${o.current.awareness}`)} · {t('motivation')} {t(`r_${o.current.motivation}`)} · {t('capability')} {t(`r_${o.current.capability}`)}</span>}
      {o.mismatch && <Alert>{t('integrityOutlet')}</Alert>}
    </div>
  );
  const Quad = ({ q }) => (
    <div className={`v2-quad ${q}`}>
      <div className="v2-quad-head"><MonitorTag value={q} /><span className="muted small">{t(`mm_${q}`)}</span></div>
      {quad(q).map((o) => <Tile key={o.outlet} o={o} />)}
    </div>
  );

  return (
    <ChartCard
      id="V2" title={t('V2')} question={t('V2q')}
      source="outlets.json · figures.csv · events.json" asOf={rivals.map((o) => o.current.rated_date).sort().at(-1)}
      ids={rivals.flatMap((o) => o.current.evidence_ids)}
      error={errors.outlets && 'outlets.json'} empty={!rivals.length} height={null}
      note={t('moderateReadsHigh')}
    >
      <div className="v2-layout">
        <div className="v2-matrix">
          <div className="v2-ylabel">{t('resource_similarity')} ↑</div>
          <div className="v2-cells">
            <Quad q="potential" /><Quad q="priority" />
            <Quad q="routine" /><Quad q="differentiation" />
          </div>
          <div className="v2-xlabel"><span>{t('r_low')}</span><span>{t('market_commonality')} →</span><span>{t('r_high')} / {t('r_moderate')}</span></div>
          {unrated.length > 0 && <div className="v2-unrated"><MonitorTag value={null} /> {unrated.map((o, i) => <Fragment key={o.outlet}>{i > 0 && ', '}<Actor name={o.outlet} /></Fragment>)}</div>}
        </div>

        <div className="v2-profile">
          <h4 className="subhead">{t('profileTitle')}</h4>
          <p className="muted small desc">{t('profileSub')}</p>
          <div className="table-wrap" tabIndex={0} style={{ maxHeight: 'none' }}>
            <table className="data profile-table">
              <thead>
                <tr><th scope="col" />{board.map((o) => <th key={o.outlet} scope="col" className={o.self ? 'self' : ''}><Actor name={o.outlet} /> <DraftTag status={o.current.status} block /></th>)}</tr>
              </thead>
              <tbody>
                {dims.map((d) => (
                  <tr key={d}>
                    <th scope="row">{t(`dim_${d}`)}</th>
                    {board.map((o) => {
                      const c = o.current.profile[d];
                      return <td key={o.outlet} className={`wrap ${o.self ? 'self' : ''}`}><CellText c={c} /><Ids ids={c.ids} max={3} /></td>;
                    })}
                  </tr>
                ))}
                <tr>
                  <th scope="row">{t('activity')}<div className="muted small">{t('activitySub')}</div></th>
                  {board.map((o) => <td key={o.outlet} className={`num ${o.self ? 'self' : ''}`}>{activity(o.outlet)}</td>)}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <ReviewList items={rivals.map((o) => ({ id: `outlet:${o.outlet}:${o.current.rated_date}`, label: <Actor name={o.outlet} />, record: o.current }))} />
    </ChartCard>
  );
}

function CellText({ c }) {
  const { lang } = useI18n();
  return <span>{c[lang] ?? c.en}</span>;
}

/** V3 — swim lanes, one per actor; a curve links each move to the move that answers it. */
export function V3Timeline() {
  const { t, pick, actor, detail } = useI18n();
  const { data, errors, manifest } = useDash();
  const [range, setRange] = useState('r12');
  const [focus, setFocus] = useState(null);

  const end = manifest?.run_date ?? (data.events ?? []).map((e) => e.event_date).sort().at(-1) ?? '2026-12-31';
  const start = range === 'r12' ? new Date(Date.parse(end) - 365 * 864e5).toISOString().slice(0, 10) : '2025-01-01';
  const events = useMemo(() => (data.events ?? []).filter((e) => e.checked_by && e.event_date >= start && e.event_date <= end), [data.events, start, end]);
  const byId = new Map(events.map((e) => [e.event_id, e]));
  const focused = focus && byId.get(focus);

  return (
    <ChartCard
      id="V3" title={t('V3')} question={t('V3q')}
      source="events.json" asOf={events.map((e) => e.event_date).sort().at(-1)}
      error={errors.events && 'events.json'} empty={!events.length} height={null}
      controls={(
        <div className="segmented" role="group" aria-label={t('range')}>
          <button type="button" aria-pressed={range === 'r12'} onClick={() => setRange('r12')}>{t('last12')}</button>
          <button type="button" aria-pressed={range === 'all'} onClick={() => setRange('all')}>{t('allTime')}</button>
        </div>
      )}
      legend={<>
        {['cooperation', 'competition', 'both', 'neutral'].map((s) => <SignalTag key={s} value={s} />)}
        <span className="legend-item muted">{t('lanesNote')}</span>
      </>}
      table={{
        columns: [
          { key: 'event_date', label: t('date') },
          { key: 'actor', label: t('actor'), format: (v) => <Actor name={v} /> },
          { key: 'target', label: t('target'), format: (v) => <Actor name={v} /> },
          { key: 'action_type', label: t('type'), format: (v) => t(`at_${v}`) },
          { key: 'signal', label: t('signal'), format: (v) => t(`s_${v}`) },
          { key: 'relevance', label: t('relevance'), format: (v) => t(`r_${v}`) },
          { key: 'responds_to', label: t('respondsTo'), format: (v) => (v ? (detail ? v : <Actor name={byId.get(v)?.actor} />) : '—') },
          { key: 'lag_days', label: t('lag'), num: true, format: (v) => v ?? '—' },
          { key: 'summary', label: t('summary'), wrap: true, format: (_, r) => pick(r, 'summary') },
        ],
        rows: [...events].reverse(),
      }}
    >
      <TimelineLanes events={events} start={start} end={end} focus={focus} onFocus={setFocus} />
      <div className="v3-detail" aria-live="polite">
        {focused ? (
          <>
            <span className="tnum muted">{focused.event_date}</span>
            <strong><Actor name={focused.actor} />{focused.target !== 'market' && <> → <Actor name={focused.target} /></>}</strong>
            <span>{pick(focused, 'summary')}</span>
            <SignalTag value={focused.signal} />
            {detail && <span className="mono muted">{focused.event_id}</span>}
          </>
        ) : <span className="muted">{t('v3Hint')}</span>}
      </div>
    </ChartCard>
  );
}

const GROUP_OF = (a) => (a === 'ETtoday' ? 'ettoday' : PLATFORMS.includes(a) ? 'platform' : RIVALS.includes(a) ? 'rival' : REFERENCE.includes(a) ? 'reference' : 'other');

/** V4 — node-link map of verified alliance moves, with the alliance options on action cards. */
export function V4AllianceMap() {
  const { t, pick, actor, detail } = useI18n();
  const { data, errors, tokens: tk } = useDash();
  const [ref, width] = useWidth();
  const alliances = useMemo(() => (data.events ?? []).filter((e) => e.checked_by && e.action_type === 'alliance_partnership' && e.target && e.target !== 'market'), [data.events]);
  const verdicts = useMemo(() => new Map(verdictBoard(data.verdicts ?? []).map((p) => [p.platform, p.current.verdict])), [data.verdicts]);
  const options = (data.recommendations ?? []).filter((r) => r.status === 'approved' && r.lever === 'players');

  const nodes = ['ETtoday', ...ACTORS.filter((a) => a !== 'ETtoday' && alliances.some((e) => e.actor === a || e.target === a))];
  const H = 360;
  const groups = { platform: [], rival: [], reference: [], other: [] };
  nodes.slice(1).forEach((n) => groups[GROUP_OF(n)].push(n));
  const pos = { ETtoday: [width / 2, H / 2] };
  const spread = (list, fx, fy) => list.forEach((n, i) => { pos[n] = [fx(i, list.length), fy(i, list.length)]; });
  spread(groups.platform, (i, n) => width * (0.25 + (0.5 * (i + 0.5)) / n), () => 52);
  spread(groups.rival, (i, n) => width * (0.25 + (0.5 * (i + 0.5)) / n), () => H - 64);
  spread(groups.reference, () => width - 70, (i, n) => H * (0.3 + (0.4 * (i + 0.5)) / n));
  spread(groups.other, () => 70, (i, n) => H * (0.3 + (0.4 * (i + 0.5)) / n));

  const pairs = new Map();
  for (const e of alliances) {
    const key = [e.actor, e.target].sort().join('|');
    if (!pairs.has(key)) pairs.set(key, []);
    pairs.get(key).push(e);
  }
  const nodeStroke = (n) => (n === 'ETtoday' ? tk['brand-2'] : PLATFORMS.includes(n) ? tk[verdicts.get(n) === 'low_priority' || verdicts.get(n) === 'none' ? 'neutral-1' : verdicts.get(n)] ?? tk.border : tk.border);

  return (
    <ChartCard
      id="V4" title={t('V4')} question={t('V4q')}
      source="events.json · recommendations.json" asOf={alliances.map((e) => e.event_date).sort().at(-1)}
      ids={alliances.map((e) => e.event_id)}
      error={errors.events && 'events.json'} empty={!alliances.length} height={null}
      legend={<>
        <LegendItem color={tk['brand-2']} kind="line">{t('g_ettoday')}</LegendItem>
        <LegendItem color={tk.muted} kind="line">{t('g_rival')} / {t('g_reference')}</LegendItem>
        <LegendItem color={tk.partner} kind="ring">{t('g_platform')}: {t('verdict')}</LegendItem>
      </>}
      note={t('alliancesNote')}
      table={{
        columns: [
          { key: 'event_date', label: t('date') },
          { key: 'actor', label: t('actor'), format: (v) => <Actor name={v} /> },
          { key: 'target', label: t('partners'), format: (v) => <Actor name={v} /> },
          { key: 'signal', label: t('signal'), format: (v) => t(`s_${v}`) },
          { key: 'summary', label: t('summary'), wrap: true, format: (_, r) => pick(r, 'summary') },
        ],
        rows: [...alliances].reverse(),
      }}
    >
      <div ref={ref} className="v4-box">
        <svg width={width} height={H} role="img" aria-label={`${t('V4')}. ${[...pairs.keys()].join('; ')}`}>
          {[...pairs.entries()].map(([key, list]) => {
            const [a, b] = key.split('|');
            const mine = a === 'ETtoday' || b === 'ETtoday';
            const [x1, y1] = pos[a], [x2, y2] = pos[b];
            return (
              <g key={key}>
                <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={mine ? tk['brand-2'] : tk.muted} strokeWidth={1.5 + list.length} strokeOpacity={mine ? 0.85 : 0.5} strokeLinecap="round">
                  <title>{list.map((e) => `${e.event_date} · ${pick(e, 'summary')}`).join('\n')}</title>
                </line>
                <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 6} fontSize={10.5} fill={tk['ink-2']} textAnchor="middle">{list.map((e) => e.event_date.slice(0, 7)).join(', ')}</text>
              </g>
            );
          })}
          {nodes.map((n) => {
            const [cx, cy] = pos[n];
            const big = n === 'ETtoday';
            return (
              <g key={n}>
                <circle cx={cx} cy={cy} r={big ? 30 : 14} fill={big ? tk['brand-2'] : tk.surface} stroke={nodeStroke(n)} strokeWidth={big ? 0 : 3} />
                {hasLogo(n) && <PlatformLogo name={n} x={cx - 8} y={cy - 8} size={16} />}
                <text x={cx} y={big ? cy + 4 : cy + 30} fontSize={big ? 12 : 11.5} fontWeight={600} fill={big ? '#ffffff' : tk.ink} textAnchor="middle"
                  paintOrder="stroke" stroke={big ? 'none' : tk.surface} strokeWidth={4}>{actor(n)}</text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="v4-options">
        <h4 className="subhead">{t('possiblePartners')}</h4>
        {options.length === 0 ? <p className="muted small">{t('noneYet')}</p> : (
          <ul className="next-list">
            {options.map((r) => (
              <li key={r.rec_id}>
                <span className="tag strong">{r.player === 'all' ? t('allPlayers') : <Actor name={r.player} />}</span>
                <span>{pick(r, 'action')}</span>
                {detail && <span className="mono muted">{r.rec_id}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </ChartCard>
  );
}
