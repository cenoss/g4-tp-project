import { useMemo } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, CircleCheck, CircleAlert, CircleDashed, Leaf } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { useDash } from '../lib/dash.js';
import {
  breaksResponseRule, cardIssues, diffRecords, emiWeek, evaluateTriggers, firedTriggers, ratingChanges, responsesTo, verdictBoard,
} from '../lib/model.js';
import { Alert, CardFoot, Disclaimer, FileError, Rating, ResponseChip, VerdictBadge, fmt } from '../components/ui.jsx';
import { ActionCard, MoveRow } from '../components/cards.jsx';

const WEEK = /^\d{4}-W\d{2}$/;

export default function WatchBrief({ section }) {
  const { t } = useI18n();
  const { data, errors } = useDash();
  const briefs = useMemo(() => [...(data.watch_briefs ?? [])].sort((a, b) => b.week.localeCompare(a.week)), [data.watch_briefs]);

  if (errors.watch_briefs) {
    return (<><Head /><FileError file="watch_briefs.json" /></>);
  }
  if (!briefs.length) return (<><Head /><div className="state">{t('noBriefs')}</div></>);

  const requested = WEEK.test(section ?? '') ? section : null;
  const brief = briefs.find((b) => b.week === requested) ?? briefs[0];
  const idx = briefs.indexOf(brief);

  return (
    <>
      <Head />
      {requested && requested !== brief.week && <Alert>{t('weekNotFound', { week: requested })}</Alert>}
      <WeekBar briefs={briefs} brief={brief} idx={idx} />
      <BriefHeadline brief={brief} />
      <div className="grid grid-3">
        <div className="span-2 stack"><Moves brief={brief} /></div>
        <div className="stack">
          <VerdictStatus brief={brief} />
          <TriggersFired brief={brief} />
          <EmiContext brief={brief} />
          <WatchNext brief={brief} />
        </div>
      </div>
      <Archive briefs={briefs} current={brief.week} />
      <Disclaimer>{t('outsideView')}</Disclaimer>
    </>
  );
}

function Head() {
  const { t } = useI18n();
  return (
    <div className="page-head">
      <h1>{t('watchTitle')}</h1>
      <p>{t('watchSub')}</p>
    </div>
  );
}

function WeekBar({ briefs, brief, idx }) {
  const { t } = useI18n();
  const older = briefs[idx + 1];
  const newer = briefs[idx - 1];
  const go = (w) => { window.location.hash = `#/watch/${w}`; };
  return (
    <div className="filterbar" id={brief.week}>
      <button type="button" className="icon-btn" disabled={!older} onClick={() => go(older.week)} aria-label={t('prevWeek')}><ChevronLeft size={14} aria-hidden /> {t('prevWeek')}</button>
      <label className="filter">
        <span className="filter-label">{t('week')}</span>
        <select className="select" value={brief.week} onChange={(e) => go(e.target.value)} aria-label={t('selectWeek')}>
          {briefs.map((b) => <option key={b.week} value={b.week}>{b.week}{b.status === 'draft' ? ` · ${t('draft')}` : ''}</option>)}
        </select>
      </label>
      <button type="button" className="icon-btn" disabled={!newer} onClick={() => go(newer.week)} aria-label={t('nextWeek')}>{t('nextWeek')} <ChevronRight size={14} aria-hidden /></button>
      <span className="filter-hint tnum">{t('period', { from: brief.period_start, to: brief.period_end })} · {t('runDate')} {brief.run_date}</span>
      <span className="topbar-spacer" />
      {brief.status === 'draft'
        ? <span className="tag draft">{t('draftBrief')}</span>
        : <span className="tag">{t('approved')} · {t('approvedBy')}: {brief.approved_by ?? '—'}</span>}
    </div>
  );
}

function BriefHeadline({ brief }) {
  const { t, pick } = useI18n();
  const sentence = pick(brief, 'headline');
  return (
    <section className="card headline-card" aria-labelledby="week-headline">
      <span className="eyebrow">{t('headline')} · <span className="tnum">{brief.week}</span></span>
      {sentence ? <h2 id="week-headline">{sentence}</h2> : <h2 id="week-headline" className="pending">{t('headlinePending')}</h2>}
    </section>
  );
}

function Moves({ brief }) {
  const { t } = useI18n();
  const { data, errors } = useDash();
  const events = new Map((data.events ?? []).map((e) => [e.event_id, e]));
  const recs = new Map((data.recommendations ?? []).map((r) => [r.rec_id, r]));
  const answered = responsesTo(data.events);
  const board = verdictBoard(data.verdicts ?? []);

  return (
    <section className="card" aria-labelledby="sec-moves">
      <header className="card-head">
        <div className="card-head-text">
          <h3 id="sec-moves">{t('movesTitle')}</h3>
          <p className="q">{t('movesSub')}</p>
        </div>
      </header>
      {errors.events && <FileError file="events.json" />}
      {brief.moves.length === 0 ? (
        <p className="quiet-state"><Leaf size={16} aria-hidden /> {t('quietWeek')}</p>
      ) : (
        <ul className="move-list">
          {brief.moves.map((m) => {
            const e = events.get(m.event_id);
            if (!e) return <li key={m.event_id}><Alert>{t('unknownEvent', { id: m.event_id })}</Alert></li>;
            return (
              <MoveRow key={m.event_id} e={e} responses={answered.get(e.event_id) ?? []}>
                <div className="response-line">
                  <ResponseChip value={m.response} />
                  <span className="muted small">{t(`respm_${m.response}`)}</span>
                </div>
                {data.verdicts && breaksResponseRule(e, m.response, data.verdicts) && <Alert>{t('ruleBreach')}</Alert>}
                {m.rec_ids.length > 0 && (
                  <div className="linked-cards">
                    <span className="subhead">{t('linkedCards')}</span>
                    {m.rec_ids.map((id) => (recs.has(id)
                      ? <ActionCard key={id} r={recs.get(id)} compact issues={cardIssues(recs.get(id), board)} />
                      : <Alert key={id}>{t('unknownCard', { id })}</Alert>))}
                  </div>
                )}
              </MoveRow>
            );
          })}
        </ul>
      )}
      <CardFoot source="watch_briefs.json · events.json · recommendations.json" asOf={brief.period_end} />
    </section>
  );
}

const changeKey = (c) => `${c.player} · ${c.rating}: ${c.from} → ${c.to}`;

function VerdictStatus({ brief }) {
  const { t, actor } = useI18n();
  const { data, errors } = useDash();
  const win = { from: brief.period_start, to: brief.period_end };
  const board = useMemo(() => verdictBoard(data.verdicts ?? [], brief.period_end), [data.verdicts, brief.period_end]);
  const computed = useMemo(() => (data.verdicts && data.outlets ? ratingChanges(data.verdicts, data.outlets, win) : null), [data.verdicts, data.outlets, win.from, win.to]);
  const diff = computed && diffRecords(brief.rating_changes, computed, changeKey);
  const changedPlayers = new Set(brief.rating_changes.map((c) => c.player));

  return (
    <section className="card" aria-labelledby="sec-vstatus">
      <header className="card-head">
        <div className="card-head-text">
          <h3 id="sec-vstatus">{t('verdictStatus')}</h3>
          <p className="q">{t('verdictStatusSub')}</p>
        </div>
      </header>
      {errors.verdicts ? <FileError file="verdicts.json" /> : (
        <ul className="vstatus-list">
          {board.map((p) => (
            <li key={p.platform} className={changedPlayers.has(p.platform) ? 'changed' : ''}>
              <div className="vstatus-top"><span className="platform-name">{p.platform}</span><VerdictBadge verdict={p.current.verdict} size="sm" /></div>
              <div className="rating-pair inline">
                <Rating label={t('cooperation_value')} value={p.current.cooperation_value} />
                <Rating label={t('competition_pressure')} value={p.current.competition_pressure} />
              </div>
            </li>
          ))}
        </ul>
      )}
      <h4 className="subhead">{t('ratingChanges')}</h4>
      {brief.rating_changes.length === 0
        ? <p className="muted small">{t('noRatingChange')}</p>
        : (
          <ul className="change-list">
            {brief.rating_changes.map((c) => (
              <li key={changeKey(c)}>
                <strong>{actor(c.player)}</strong> · {t(c.rating)}: <Rating value={c.from} /> <ArrowRight size={12} aria-hidden /> <Rating value={c.to} />
              </li>
            ))}
          </ul>
        )}
      {diff && (diff.missing.length > 0 || diff.extra.length > 0) && (
        <Alert>{t('changesMismatch', { missing: diff.missing.join('; ') || '—', extra: diff.extra.join('; ') || '—' })}</Alert>
      )}
    </section>
  );
}

const trigKey = (r) => `${r.trigger} · ${r.player ?? 'all'} · ${r.detail}`;
const TRIGGER_ICON = { fired: CircleAlert, clear: CircleCheck, unavailable: CircleDashed };

function TriggersFired({ brief }) {
  const { t, detail, actor } = useI18n();
  const { data } = useDash();
  const win = { from: brief.period_start, to: brief.period_end };
  const results = useMemo(() => evaluateTriggers(data, win), [data, win.from, win.to]);
  const diff = diffRecords(brief.triggers_fired, firedTriggers(results), trigKey);
  const checkable = results.every((r) => r.status !== 'unavailable');

  return (
    <section className="card" aria-labelledby="sec-tfired">
      <header className="card-head">
        <div className="card-head-text">
          <h3 id="sec-tfired">{t('triggersFired')}</h3>
          <p className="q">{t('triggersFiredSub')}</p>
        </div>
      </header>
      <ul className="trigger-list">
        {results.map((r) => {
          const stored = brief.triggers_fired.filter((s) => s.trigger === r.id);
          const status = r.status === 'unavailable' ? 'unavailable' : stored.length ? 'fired' : 'clear';
          const Icon = TRIGGER_ICON[status];
          return (
            <li key={r.id}>
              <span className={`trigger-icon ${status}`}><Icon size={15} aria-hidden /></span>
              <div className="trigger-body">
                <div className="trigger-title">{t(`trig_${r.id}`)} <span className={`status-text ${status}`}>{t(status)}</span></div>
                {stored.length > 0 ? (
                  <div className="action-meta" style={{ marginTop: 4 }}>
                    {stored.map((s) => <span key={trigKey(s)} className="tag">{s.player ? actor(s.player) : t('allPlayers')}{detail && s.detail ? ` · ${s.detail}` : ''}</span>)}
                  </div>
                ) : <div className="trigger-rule">{t(`trig_${r.id}_rule`)}</div>}
              </div>
            </li>
          );
        })}
      </ul>
      {checkable && (diff.missing.length > 0 || diff.extra.length > 0) && (
        <Alert>{t('triggersMismatch', { missing: diff.missing.join('; ') || '—', extra: diff.extra.join('; ') || '—' })}</Alert>
      )}
    </section>
  );
}

function EmiContext({ brief }) {
  const { t } = useI18n();
  const { data } = useDash();
  const e = brief.emi_context;
  const computed = data.emi_stock_daily ? emiWeek(data.emi_stock_daily, { from: brief.period_start, to: brief.period_end }) : null;
  const mismatch = computed && (computed.week_close !== e.week_close || computed.week_change_pct !== e.week_change_pct);
  return (
    <section className="card" aria-labelledby="sec-emiw">
      <header className="card-head">
        <div className="card-head-text">
          <h3 id="sec-emiw">{t('emiWeekTitle')}</h3>
          <p className="q">{t('emiWeekSub')}</p>
        </div>
      </header>
      <div className="stat-value">
        {e.week_close != null ? `NT$${fmt.num(e.week_close, 2)}` : '—'}
        {e.week_change_pct != null && (
          <span className="stat-delta">{fmt.signedPct(e.week_change_pct)} {t('weekChange')}</span>
        )}
      </div>
      {mismatch && <Alert>{t('emiMismatch', { close: fmt.num(computed.week_close, 2), chg: fmt.signedPct(computed.week_change_pct) })}</Alert>}
      <CardFoot source="watch_briefs.json · emi_stock_daily.csv" contextOnly />
    </section>
  );
}

function WatchNext({ brief }) {
  const { t, pick } = useI18n();
  return (
    <section className="card" aria-labelledby="sec-wnext">
      <header className="card-head"><div className="card-head-text"><h3 id="sec-wnext">{t('watchNext')}</h3></div></header>
      {brief.watch_next.length === 0 ? <p className="muted small">{t('nothingScheduled')}</p> : (
        <ul className="next-list">
          {brief.watch_next.map((w) => (
            <li key={`${w.date}-${w.label_en}`}><span className="tnum muted">{w.date}</span><span>{pick(w, 'label')}</span></li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Archive({ briefs, current }) {
  const { t, pick } = useI18n();
  return (
    <section className="card" aria-labelledby="sec-archive">
      <header className="card-head">
        <div className="card-head-text">
          <h3 id="sec-archive">{t('archive')}</h3>
          <p className="q">{t('archiveSub')}</p>
        </div>
      </header>
      <ul className="archive-list">
        {briefs.map((b) => (
          <li key={b.week}>
            <a href={`#/watch/${b.week}`} aria-current={b.week === current ? 'page' : undefined}>
              <span className="tnum" style={{ fontWeight: 600 }}>{b.week}</span>
              <span className="tnum muted small">{t('period', { from: b.period_start, to: b.period_end })}</span>
              <span className="archive-headline">{pick(b, 'headline') ?? <em className="muted">{t('headlinePending')}</em>}</span>
              <span className="action-meta">
                {b.status === 'draft' && <span className="tag draft">{t('draft')}</span>}
                <span className="tag">{b.moves.length} · {t('movesTitle')}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
