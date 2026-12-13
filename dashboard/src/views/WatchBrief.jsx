import { useEffect, useMemo } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, CircleAlert, CircleCheck, CircleDashed, History, Link as LinkIcon, Printer } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { useDash } from '../lib/dash.js';
import { buildHash, navigate, useRoute } from '../lib/route.js';
import { approvedLabel, approversOf } from '../lib/approval.js';
import {
  breaksResponseRule, cardIssues, diffRecords, evaluateTriggers, firedTriggers, ratingChanges, responsesTo, verdictBoard,
} from '../lib/model.js';
import { Alert, Button, Callout, Card, CardFoot, Disclaimer, DraftTag, FileError, Header, LinkedText, Rating, RejectedTag, ResponseChip, State, Tag, VerdictBadge } from '../components/ui.jsx';
import { ActionCard, FeedItem } from '../components/cards.jsx';
import { ObjectLink } from '../components/ObjectLink.jsx';
import { useCopy } from '../components/Toast.jsx';
import { useTracking } from '../lib/tracking.jsx';
import { Actor } from '../components/PlatformLogo.jsx';
import { WeekStrip } from '../charts/WeekRibbon.jsx';

const WEEK = /^\d{4}-W\d{2}$/;

/** Port: one weekly brief at a time, with the week picker, its headline, the moves of the week, rating changes and triggers. */
export default function WatchBrief() {
  const { t } = useI18n();
  const { data, errors } = useDash();
  const { section } = useRoute();
  const briefs = useMemo(() => [...(data.watch_briefs ?? [])].sort((a, b) => b.week.localeCompare(a.week)), [data.watch_briefs]);
  const head = <Header level={1} title={t('navWatch')} sub={t('watchTitle')} desc={t('watchSub')} />;

  if (errors.watch_briefs) return <>{head}<FileError file="watch_briefs.json" /></>;
  if (!briefs.length) return <>{head}<State kind="empty">{t('noBriefs')}</State></>;

  const requested = WEEK.test(section ?? '') ? section : null;
  const brief = briefs.find((b) => b.week === requested) ?? briefs[0];
  const idx = briefs.indexOf(brief);

  return (
    <>
      {head}
      {brief.status !== 'approved' && <><PrintDraftBand text={t('draftBand')} /><p className="print-only print-band">{t('draftBand')}</p></>}
      <p className="print-only text-label">{t('marksNotPrinted')}</p>
      {requested && requested !== brief.week && <Alert>{t('weekNotFound', { week: requested })}</Alert>}
      <WeekBar briefs={briefs} brief={brief} idx={idx} />
      <BriefHeadline brief={brief} />
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-6 items-start">
        <div className="min-w-0 flex flex-col gap-6">
          <WeekStrip brief={brief} />
          <Moves brief={brief} />
        </div>
        <div className="min-w-0 flex flex-col gap-4">
          <TriggersFired brief={brief} />
          <VerdictStatus brief={brief} />
          <WatchNext brief={brief} />
        </div>
      </div>
      <Archive briefs={briefs} current={brief.week} />
      <Disclaimer first>{t('outsideView')}</Disclaimer>
    </>
  );
}

function WeekBar({ briefs, brief, idx }) {
  const { t } = useI18n();
  const copy = useCopy();
  const older = briefs[idx + 1];
  const newer = briefs[idx - 1];
  const go = (w) => navigate(buildHash('watch', w));
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2" id={brief.week}>
      <div className="week-pager">
        <Button variant="ghost" iconOnly disabled={!older} onClick={() => go(older.week)} aria-label={t('prevWeek')} title={t('prevWeek')}><ChevronLeft size={16} aria-hidden /></Button>
        <select className="select" value={brief.week} onChange={(e) => go(e.target.value)} aria-label={t('selectWeek')}>
          {briefs.map((b) => <option key={b.week} value={b.week}>{b.week}{b.status === 'draft' ? ` · ${t('draft')}` : ''}</option>)}
        </select>
        <Button variant="ghost" iconOnly disabled={!newer} onClick={() => go(newer.week)} aria-label={t('nextWeek')} title={t('nextWeek')}><ChevronRight size={16} aria-hidden /></Button>
      </div>
      <span className="text-meta text-ink-2 tnum">{t('period', { from: brief.period_start, to: brief.period_end })}<span className="text-muted"> · {t('runDate')} {brief.run_date}</span></span>
      <Button variant="ghost" size="sm" onClick={() => copy(window.location.href)}><LinkIcon size={14} aria-hidden /> {t('copyLink')}</Button>
      <Button variant="ghost" size="sm" onClick={() => window.print()}><Printer size={14} aria-hidden /> {t('print')}</Button>
      <span className="flex-1" />
      {brief.status === 'rejected'
        ? <RejectedTag record={brief} />
        : brief.status === 'draft'
          ? <DraftTag status="draft" />
          : <Tag variant="good" wrap>{t('approved')} · {approvedLabel(t, approversOf(brief.approved_by))}</Tag>}
    </div>
  );
}

function BriefHeadline({ brief }) {
  const { t, pick } = useI18n();
  const sentence = pick(brief, 'headline');
  return (
    <section className="headline md flex flex-col gap-3" aria-labelledby="week-headline">
      <div className="flex flex-wrap items-center gap-x-2 text-label text-muted">
        <span>{t('headline')}</span><span aria-hidden>·</span><span className="tnum">{brief.week}</span>
        <DraftTag status={brief.status} />
      </div>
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
  const list = brief.moves.map((m) => m.event_id).filter((id) => events.has(id));

  return (
    <Card as="section" aria-labelledby="sec-moves">
      <Header level={2} id="sec-moves" title={t('movesTitle')} sub={t('moveShortPortSub')} desc={t('movesSub')} meta={<a className="text-link text-meta" href={buildHash('analytics', 'timeline', { wk: brief.week, range: 'all' })}>{t('seeWeekOnTimeline')}</a>} />
      {errors.events && <FileError file="events.json" />}
      {brief.moves.length === 0 ? (
        <State kind="quiet" size="sm">{t('quietWeek')}</State>
      ) : (
        <ol className="feed">
          {brief.moves.map((m) => {
            const e = events.get(m.event_id);
            if (!e) return <li key={m.event_id} className="list-none py-2"><Alert>{t('unknownEvent', { id: m.event_id })}</Alert></li>;
            return (
              <FeedItem key={m.event_id} e={e} list={list} responses={answered.get(e.event_id) ?? []}>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-meta">
                  <ResponseChip value={m.response} />
                  <span className="text-ink-2">{t(`respm_${m.response}`)}</span>
                </div>
                {data.verdicts && breaksResponseRule(e, m.response, data.verdicts) && <Alert>{t('ruleBreach')}</Alert>}
                {m.rec_ids.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <h3 className="text-label font-semibold text-ink-2">{t('linkedCards')}</h3>
                    {m.rec_ids.map((id) => (recs.has(id)
                      ? <ActionCard key={id} r={recs.get(id)} compact issues={cardIssues(recs.get(id), board)} />
                      : <Alert key={id}>{t('unknownCard', { id })}</Alert>))}
                  </div>
                )}
              </FeedItem>
            );
          })}
        </ol>
      )}
      <CardFoot source="watch_briefs.json · events.json · recommendations.json" asOf={brief.period_end} />
    </Card>
  );
}

const changeKey = (c) => `${c.player} · ${c.rating}: ${c.from} → ${c.to}`;

function VerdictStatus({ brief }) {
  const { t } = useI18n();
  const { data, errors } = useDash();
  const win = { from: brief.period_start, to: brief.period_end };
  const board = useMemo(() => verdictBoard(data.verdicts ?? [], brief.period_end), [data.verdicts, brief.period_end]);
  const computed = useMemo(() => (data.verdicts && data.outlets ? ratingChanges(data.verdicts, data.outlets, win) : null), [data.verdicts, data.outlets, win.from, win.to]);
  const diff = computed && diffRecords(brief.rating_changes, computed, changeKey);
  const changedPlayers = new Set(brief.rating_changes.map((c) => c.player));

  return (
    <Card as="section" aria-labelledby="sec-vstatus" className="flex flex-col gap-3">
      <Header level={2} id="sec-vstatus" title={t('verdictStatus')} desc={t('verdictStatusSub')} className="!mb-0" />
      {errors.verdicts ? <FileError file="verdicts.json" /> : (
        <ul className="list-none m-0 p-0 flex flex-col gap-2">
          {board.map((p) => (
            <li key={p.platform} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-1.5 border-b border-rule last:border-0">
              <span className="font-semibold text-body"><Actor name={p.platform} /></span>
              <VerdictBadge verdict={p.current.verdict} size="sm" />
              <span className="flex flex-wrap gap-x-3 basis-full">
                <Rating label={t('cooperation_value')} value={p.current.cooperation_value} tone="partner" inline showLabel />
                <Rating label={t('competition_pressure')} value={p.current.competition_pressure} tone="rival" inline showLabel />
                {changedPlayers.has(p.platform) && <Callout icon={History}>{t('changedThisWeek')}</Callout>}
              </span>
            </li>
          ))}
        </ul>
      )}
      <h3 className="subhead">{t('ratingChanges')}</h3>
      {brief.rating_changes.length === 0
        ? <State kind="empty" size="sm">{t('noRatingChange')}</State>
        : (
          <ul className="list-none m-0 p-0 flex flex-col gap-1.5 text-meta">
            {brief.rating_changes.map((c) => (
              <li key={changeKey(c)} className="flex flex-wrap items-center gap-x-1.5">
                <strong><Actor name={c.player} /></strong> · {t(c.rating)}: <Rating value={c.from} inline /> <ArrowRight size={12} aria-hidden /> <Rating value={c.to} inline />
              </li>
            ))}
          </ul>
        )}
      {diff && (diff.missing.length > 0 || diff.extra.length > 0) && (
        <Alert>{t('changesMismatch', { missing: diff.missing.join('; ') || '—', extra: diff.extra.join('; ') || '—' })}</Alert>
      )}
    </Card>
  );
}

const trigKey = (r) => `${r.trigger} · ${r.player ?? 'all'} · ${r.detail}`;
const TRIGGER_ICON = { fired: CircleAlert, clear: CircleCheck, unavailable: CircleDashed };

function TriggersFired({ brief }) {
  const { t, detail } = useI18n();
  const { data } = useDash();
  const win = { from: brief.period_start, to: brief.period_end };
  const results = useMemo(() => evaluateTriggers(data, win), [data, win.from, win.to]);
  const diff = diffRecords(brief.triggers_fired, firedTriggers(results), trigKey);
  const checkable = results.every((r) => r.status !== 'unavailable');

  return (
    <Card as="section" aria-labelledby="sec-tfired" className="flex flex-col gap-3">
      <Header level={2} id="sec-tfired" title={t('triggersFired')} desc={t('triggersFiredSub')} className="!mb-0" />
      <ul className="list-none m-0 p-0 flex flex-col gap-3">
        {results.map((r) => {
          const stored = brief.triggers_fired.filter((s) => s.trigger === r.id);
          const status = r.status === 'unavailable' ? 'unavailable' : stored.length ? 'fired' : 'clear';
          const Icon = TRIGGER_ICON[status];
          return (
            <li key={r.id} className="flex gap-2.5">
              <Icon size={16} className={status === 'fired' ? 'text-ink mt-0.5' : 'text-muted mt-0.5'} aria-hidden />
              <div className="min-w-0 flex-1">
                <div className="text-meta font-medium text-ink">{t(`trig_${r.id}`)} <span className={status === 'fired' ? 'font-semibold' : 'text-muted font-normal'}>· {t(status)}</span></div>
                {stored.length > 0 ? (
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {stored.map((s) => <Tag key={trigKey(s)} wrap>{s.player ? <Actor name={s.player} /> : t('allPlayers')}{detail && s.detail && <> · <LinkedText text={s.detail} /></>}</Tag>)}
                  </div>
                ) : <p className="text-label text-muted">{t(`trig_${r.id}_rule`)}</p>}
              </div>
            </li>
          );
        })}
      </ul>
      {checkable && (diff.missing.length > 0 || diff.extra.length > 0) && (
        <Alert>{t('triggersMismatch', { missing: diff.missing.join('; ') || '—', extra: diff.extra.join('; ') || '—' })}</Alert>
      )}
    </Card>
  );
}

function WatchNext({ brief }) {
  const { t, pick } = useI18n();
  return (
    <Card as="section" aria-labelledby="sec-wnext" className="flex flex-col gap-3">
      <Header level={2} id="sec-wnext" title={t('watchNext')} className="!mb-0" />
      {brief.watch_next.length === 0 ? <State kind="empty" size="sm">{t('nothingScheduled')}</State> : (
        <ul className="list-none m-0 p-0 flex flex-col gap-2 text-meta">
          {brief.watch_next.map((w) => (
            <li key={`${w.date}-${w.label_en}`} className="flex gap-3"><span className="tnum text-muted shrink-0">{w.date}</span><span><LinkedText text={pick(w, 'label')} /></span></li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Archive({ briefs, current }) {
  const { t, pick } = useI18n();
  const tracking = useTracking();
  return (
    <Card as="section" aria-labelledby="sec-archive">
      <Header level={2} id="sec-archive" title={t('archive')} sub={t('eyebrowArchive')} desc={t('archiveSub')} />
      <ul className="list-none m-0 p-0">
        {briefs.map((b) => (
          <li key={b.week}>
            <a className="row-link no-underline flex-wrap" href={buildHash('watch', b.week)} aria-current={b.week === current ? 'page' : undefined}>
              <span className="font-semibold tnum shrink-0">{b.week}</span>
              <span className="tnum text-muted text-meta shrink-0">{t('period', { from: b.period_start, to: b.period_end })}</span>
              <span className="min-w-0 flex-1 basis-[240px] text-ink-2">{pick(b, 'headline') ?? <em className="text-muted">{t('headlinePending')}</em>}</span>
              {tracking.hasVisited && b.run_date > tracking.previousDay && <Tag variant="new">{t('newTag')}</Tag>}
              <DraftTag status={b.status} />
              <Tag>{b.moves.length} · {t('movesTitle')}</Tag>
            </a>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Hands the draft band's text to the print stylesheet's page margin box, so every printed page carries it. */
function PrintDraftBand({ text }) {
  useEffect(() => {
    document.documentElement.style.setProperty('--print-draft', JSON.stringify(text));
    return () => document.documentElement.style.removeProperty('--print-draft');
  }, [text]);
  return null;
}
