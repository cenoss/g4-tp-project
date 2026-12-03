import { useMemo } from 'react';
import { ArrowRight, CalendarRange, CircleAlert, CircleCheck, CircleDashed, History } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { useDash } from '../lib/dash.js';
import {
  HORIZONS, PLATFORMS, RIVALS, TRIGGERS, cardIssues, emiWeek, evaluateTriggers, outletBoard, responsesTo,
  topActionsByHorizon, verdictBoard,
} from '../lib/model.js';
import { Alert, CardFoot, Disclaimer, FileError, Ids, MonitorTag, Rating, ResponseChip, VerdictBadge, fmt } from '../components/ui.jsx';
import { ActionCard, MoveRow } from '../components/cards.jsx';

export default function ExecutiveBrief() {
  const { t, detail } = useI18n();
  const { data, errors, manifest } = useDash();
  const board = useMemo(() => verdictBoard(data.verdicts ?? []), [data.verdicts]);
  const latestBrief = useMemo(() => [...(data.watch_briefs ?? [])].sort((a, b) => a.week.localeCompare(b.week)).at(-1), [data.watch_briefs]);

  return (
    <>
      <div className="page-head">
        <h1>{t('briefTitle')}</h1>
        <p>{t('briefSub')}</p>
      </div>

      <Headline board={board} />

      <section className="section" aria-labelledby="sec-verdicts">
        <div className="section-head">
          <h2 id="sec-verdicts">{t('verdictBoard')}</h2>
          <p>{t('verdictBoardSub')}</p>
          <a className="section-link" href="#/analytics/V1">V1 <ArrowRight size={13} aria-hidden /></a>
        </div>
        {errors.verdicts ? <FileError file="verdicts.json" /> : (
          <div className="grid grid-4">
            {board.map((p) => <VerdictCard key={p.platform} p={p} />)}
          </div>
        )}
        <HowVerdict />
      </section>

      <TopActions board={board} />

      <div className="grid grid-3">
        <div className="span-2 stack">
          <CompetitiveWatch latestBrief={latestBrief} />
        </div>
        <div className="stack">
          <ParentContext />
          <Triggers latestBrief={latestBrief} />
        </div>
      </div>

      <Evidence manifest={manifest} detail={detail} />
      <Disclaimer>{t('outsideView')}</Disclaimer>
    </>
  );
}

function Headline({ board }) {
  const { t, pick, detail } = useI18n();
  const { manifest } = useDash();
  const sentence = pick(manifest, 'headline');
  const confirmed = board.map((p) => p.current.rated_date).sort().at(-1);
  return (
    <section className="card headline-card" aria-labelledby="headline">
      <span className="eyebrow">{t('headline')}</span>
      {sentence ? <h2 id="headline">{sentence}</h2> : <h2 id="headline" className="pending">{t('headlinePending')}</h2>}
      <p className="headline-q">{t('question')}</p>
      <div className="headline-meta">
        <div><span>{t('runDate')}</span><span className="tnum">{manifest?.run_date ?? '—'}</span></div>
        <div><span>{t('ratingsConfirmed')}</span><span className="tnum">{confirmed ?? '—'}</span></div>
        {detail && <div><span>{t('version')}</span><span className="mono">{manifest?.version ?? '—'}</span></div>}
      </div>
    </section>
  );
}

export function VerdictCard({ p }) {
  const { t, pick } = useI18n();
  const { current, previous, mismatch } = p;
  const changed = previous && previous.verdict !== current.verdict;
  return (
    <article className="card verdict-card" data-verdict={current.verdict} aria-label={`${p.platform}: ${t(`v_${current.verdict}`)}`}>
      <div className="verdict-top">
        <span className="platform-name">{p.platform}</span>
        <VerdictBadge verdict={current.verdict} />
      </div>
      <p className="verdict-meaning">{t(`vm_${current.verdict}`)}</p>
      <div className="rating-pair">
        <Rating label={t('cooperation_value')} value={current.cooperation_value} />
        <Rating label={t('competition_pressure')} value={current.competition_pressure} />
      </div>
      <p className="verdict-reason">{pick(current, 'reason')}</p>
      <div className="verdict-foot">
        {changed
          ? <span className="flag-inline"><History size={12} aria-hidden /> {t('changedFrom', { v: t(`v_${previous.verdict}`) })}</span>
          : <span className="muted">{t('ratedOn', { date: current.rated_date })}</span>}
        <Ids ids={current.evidence_ids} max={3} />
      </div>
      {mismatch && <Alert>{t('integrity')}</Alert>}
    </article>
  );
}

export function HowVerdict() {
  const { t } = useI18n();
  const rows = [
    ['cmpCoopHigher', 'partner'], ['cmpCompHigher', 'rival'], ['cmpEqual', 'both'], ['cmpBothLow', 'low_priority'], ['cmpInsufficient', 'none'],
  ];
  return (
    <details className="how-score">
      <summary>{t('howVerdict')}</summary>
      <p>{t('howVerdictBody')}</p>
      <table className="data compact-table">
        <thead><tr><th scope="col">{t('comparison')}</th><th scope="col">{t('verdict')}</th><th scope="col">{t('meaning')}</th></tr></thead>
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={v}><td>{t(k)}</td><td><VerdictBadge verdict={v} size="sm" /></td><td className="wrap">{t(`vm_${v}`)}</td></tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

function TopActions({ board }) {
  const { t } = useI18n();
  const { data, errors } = useDash();
  const recs = data.recommendations ?? [];
  const drafts = recs.filter((r) => r.status !== 'approved').length;
  const byHorizon = topActionsByHorizon(recs);

  return (
    <section className="section" aria-labelledby="sec-actions">
      <div className="section-head">
        <h2 id="sec-actions">{t('topActions')}</h2>
        <p>{t('topActionsSub')}</p>
        {drafts > 0 && <span className="tag draft">{t('draftsPending', { n: drafts })}</span>}
      </div>
      {errors.recommendations ? <FileError file="recommendations.json" /> : (
        <div className="grid grid-3">
          {HORIZONS.map((h) => (
            <div className="horizon-col" key={h}>
              <div className="horizon-head"><h3>{t(h)}</h3><span>{t(`${h}Sub`)}</span></div>
              {byHorizon[h].length === 0 && <p className="muted small">{t('noActions')}</p>}
              {byHorizon[h].map((r) => <ActionCard key={r.rec_id} r={r} id={`rec-${r.rec_id}`} issues={cardIssues(r, board)} />)}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function CompetitiveWatch({ latestBrief }) {
  const { t, actor } = useI18n();
  const { data, errors } = useDash();
  const rivals = useMemo(() => outletBoard(data.outlets ?? []).filter((o) => !o.self), [data.outlets]);
  const answered = useMemo(() => responsesTo(data.events), [data.events]);
  const chosen = useMemo(() => new Map((data.watch_briefs ?? []).flatMap((b) => b.moves.map((m) => [m.event_id, m.response]))), [data.watch_briefs]);
  const recent = useMemo(() => (data.events ?? [])
    .filter((e) => e.checked_by && (PLATFORMS.includes(e.actor) || RIVALS.includes(e.actor) || e.action_type === 'alliance_partnership'))
    .sort((a, b) => b.event_date.localeCompare(a.event_date))
    .slice(0, 6), [data.events]);

  return (
    <section className="card" aria-labelledby="sec-watch">
      <header className="card-head">
        <div className="card-head-text">
          <h3 id="sec-watch">{t('competitiveWatch')}</h3>
          <p className="q">{t('competitiveWatchSub')}</p>
        </div>
        <a className="icon-btn" href={latestBrief ? `#/watch/${latestBrief.week}` : '#/watch'}>
          <CalendarRange size={14} aria-hidden /> {t('latestWeekly')}{latestBrief && <span className="tnum">· {latestBrief.week}</span>}
        </a>
      </header>

      {errors.outlets ? <FileError file="outlets.json" /> : (
        <div className="rival-strip">
          {rivals.map((o) => (
            <a key={o.outlet} className="rival-tile" href="#/analytics/V2">
              <div className="rival-top"><span className="platform-name">{o.outlet}</span><MonitorTag value={o.current.monitoring_priority} /></div>
              <Rating label={t('market_commonality')} value={o.current.market_commonality} />
              <Rating label={t('resource_similarity')} value={o.current.resource_similarity} />
              <Rating label={t('response_likelihood')} value={o.current.response_likelihood} />
              {o.mismatch && <Alert>{t('integrityOutlet')}</Alert>}
            </a>
          ))}
        </div>
      )}

      <h4 className="subhead">{t('recentMoves')}</h4>
      {errors.events ? <FileError file="events.json" /> : (
        <ul className="move-list">
          {recent.map((e) => (
            <MoveRow key={e.event_id} e={e} responses={answered.get(e.event_id) ?? []}>
              {chosen.has(e.event_id) && <div className="action-meta"><ResponseChip value={chosen.get(e.event_id)} /></div>}
            </MoveRow>
          ))}
        </ul>
      )}
      <CardFoot source="outlets.json · events.json · watch_briefs.json" asOf={recent[0]?.event_date} />
    </section>
  );
}

function ParentContext() {
  const { t } = useI18n();
  const { data, errors } = useDash();
  const stock = data.emi_stock_daily;
  const last = stock?.at(-1);
  const week = useMemo(() => {
    if (!last) return null;
    const d = new Date(last.date);
    const monday = new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10);
    return emiWeek(stock, { from: monday, to: last.date });
  }, [stock, last]);

  const seg = (data.figures ?? []).filter((f) => f.subject === 'EMI' && f.metric === 'revenue_ntd_m');
  const year = seg.map((f) => String(f.period)).sort().at(-1);
  const segRows = seg.filter((f) => String(f.period) === year);
  const max = Math.max(...segRows.map((f) => f.value), 1);

  return (
    <section className="card" aria-labelledby="sec-parent">
      <header className="card-head">
        <div className="card-head-text">
          <h3 id="sec-parent">{t('parentContext')}</h3>
          <p className="q">{t('parentContextSub')}</p>
        </div>
      </header>
      {errors.emi_stock_daily ? <FileError file="emi_stock_daily.csv" /> : (
        <a className="stat-tile link-tile" href="#/analytics/C4">
          <span className="stat-label">{t('lastClose')} · <span className="tnum">{last?.date}</span></span>
          <span className="stat-value">NT${fmt.num(last?.close, 2)}
            {week?.week_change_pct != null && (
              <span className="stat-delta">
                {fmt.signedPct(week.week_change_pct)} {t('weekChange')}
              </span>
            )}
          </span>
        </a>
      )}
      {errors.figures ? <FileError file="figures.csv" /> : year && (
        <div className="seg-list">
          <span className="stat-label">{t('revenueBySegment', { year })}</span>
          {segRows.map((f) => (
            <div className="seg-row" key={f.figure_id}>
              <span>{t(`seg_${f.detail}`)}</span>
              <span className="seg-track" aria-hidden><span style={{ width: `${(f.value / max) * 100}%` }} /></span>
              <span className="tnum">NT${fmt.int(f.value)}M</span>
            </div>
          ))}
        </div>
      )}
      <CardFoot source="emi_stock_daily.csv · figures.csv" contextOnly ids={segRows.map((f) => f.figure_id)} />
    </section>
  );
}

const TRIGGER_ICON = { fired: CircleAlert, clear: CircleCheck, unavailable: CircleDashed };

function Triggers({ latestBrief }) {
  const { t, detail, actor } = useI18n();
  const { data } = useDash();
  const win = latestBrief ? { from: latestBrief.period_start, to: latestBrief.period_end } : null;
  const results = useMemo(() => (win ? evaluateTriggers(data, win) : TRIGGERS.map((id) => ({ id, status: 'unavailable', hits: [] }))), [data, win?.from, win?.to]);
  const approved = (data.recommendations ?? []).filter((r) => r.status === 'approved');

  return (
    <section className="card" aria-labelledby="sec-triggers">
      <header className="card-head">
        <div className="card-head-text">
          <h3 id="sec-triggers">{t('risksTriggers')}</h3>
          <p className="q">{t('risksTriggersSub')}{latestBrief && <> · <span className="tnum">{latestBrief.week}</span></>}</p>
        </div>
      </header>
      <ul className="trigger-list">
        {results.map((tr) => {
          const Icon = TRIGGER_ICON[tr.status];
          const cards = approved.filter((r) => r.revisit_trigger === tr.id).length;
          return (
            <li key={tr.id}>
              <span className={`trigger-icon ${tr.status}`}><Icon size={15} aria-hidden /></span>
              <div className="trigger-body">
                <div className="trigger-title">{t(`trig_${tr.id}`)} <span className={`status-text ${tr.status}`}>{t(tr.status)}</span></div>
                <div className="trigger-rule">{t(`trig_${tr.id}_rule`)} → {t(`trig_${tr.id}_act`)}</div>
                {tr.status === 'fired' && (
                  <div className="action-meta" style={{ marginTop: 4 }}>
                    {tr.hits.map((h) => <span key={h.player ?? 'all'} className="tag">{actor(h.player)}{detail ? ` · ${h.ids.join(', ')}` : ''}</span>)}
                  </div>
                )}
                <div className="trigger-cards muted">{t('cardsReopened', { n: cards })}</div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Evidence({ manifest, detail }) {
  const { t } = useI18n();
  const links = ['V1', 'V2', 'V3', 'V4', 'C1', 'C2', 'C3', 'C4'];
  return (
    <section className="card" aria-labelledby="sec-evidence">
      <header className="card-head">
        <div className="card-head-text">
          <h3 id="sec-evidence">{t('evidence')}</h3>
          <p className="q">{t('evidenceSub')}</p>
        </div>
      </header>
      <div className="evidence-links">
        {links.map((id) => (
          <a key={id} href={`#/analytics/${id}`} className="evidence-link">
            <span className="id-badge">{id}</span><span>{t(id)}</span>
          </a>
        ))}
      </div>
      {detail && manifest && (
        <>
          <p className="q muted">
            {t('version')} <span className="mono">{manifest.version}</span> · {t('runDate')} {manifest.run_date} · {t('checkedBy')}: {manifest.checked_by ?? t('unverified')}
          </p>
          <div className="manifest-files">
            {(manifest.files ?? []).map((f) => (
              <div key={f.name}>
                <span className="mono">{f.name}</span>
                <span className="muted tnum">{fmt.int(f.rows)} {t('rows')} · <span className="mono" title="checksum">{String(f.checksum).slice(0, 8)}</span></span>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

