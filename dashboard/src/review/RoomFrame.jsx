import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, BookOpen, CalendarRange, CircleOff, Clock, Copy, History as HistoryIcon, Info, Keyboard, LoaderCircle, Lock, RadioTower, RotateCw, X } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { buildHash, setQuery } from '../lib/route.js';
import { useToast } from '../components/Toast.jsx';
import { Button } from '../components/ui.jsx';
import { useLive, useReview } from './context.js';
import { isPersisted, lock, returnHash, useAnalyst } from './gateStore.js';
import { ConnState, JobTicker, ReadOnlyLine } from './StatusStrip.jsx';
import { SignIn } from './slots.jsx';
import { START_COMMAND } from './LocalOnly.jsx';
import { REVIEW_API } from './gateConfig.js';
import { clockTime } from './labels.jsx';
import { SiteFooter } from '../components/SiteFooter.jsx';
import { ROOM_TABS, stageOf } from '../lib/roomNav.js';
import { AGENT_ICON } from './labels.jsx';


function LockGlyph() {
  const { t } = useI18n();
  return <span className="rm-badge"><Lock size={11} aria-hidden /><span className="sr-only">{t('localOnlySr')}</span></span>;
}

/** A1: the server stopped answering. Recovery is automatic (3 s ticks); Retry ticks at once. */
function OfflineBanner() {
  const { t } = useI18n();
  const r = useReview();
  const toast = useToast();
  const h2 = useRef(null);
  useEffect(() => {
    // A write control may have just disappeared under the keyboard: land on the banner instead of the page body.
    const id = setTimeout(() => { if (document.activeElement === document.body || !document.activeElement) h2.current?.focus(); }, 0);
    return () => clearTimeout(id);
  }, []);
  const copy = () => navigator.clipboard?.writeText(START_COMMAND).then(() => toast.show(t('copied'), { ms: 3000 }), () => {});
  return (
    <div className="rm-banner">
      <CircleOff size={16} aria-hidden />
      <h2 ref={h2} tabIndex={-1}>{t(REVIEW_API ? 'connServiceOffline' : 'connOfflineTitle')}</h2>
      {!REVIEW_API && <code className="rm-cmd">{START_COMMAND}</code>}
      {!REVIEW_API && <Button size="sm" variant="ghost" onClick={copy}><Copy size={14} aria-hidden />{t('copy')}</Button>}
      <Button size="sm" onClick={() => r.retry?.()}><RotateCw size={14} aria-hidden />{t('connRetryNow')}</Button>
      <span className="text-label" aria-live="off">{t('connLastChecked', { time: clockTime(r.lastCheckAt) })}</span>
    </div>
  );
}

/** The room's frame: console band, room nav, live region, then the section in <main>. */
export default function RoomFrame({ section, counts, gateCounts, titleOf, display, onOpenSheet, children }) {
  const { t } = useI18n();
  const r = useReview();
  const { message } = useLive();
  const [storageNote, setStorageNote] = useState(() => !isPersisted());
  const analyst = useAnalyst();
  const local = r.mode === 'local';
  const lockedTabs = !local || r.roomState === 'A1';
  const jobs = r.jobs ?? [];
  const railRef = useRef(null);
  useEffect(() => { railRef.current?.querySelector('[aria-current=page]')?.scrollIntoView?.({ inline: 'nearest', block: 'nearest' }); }, [section]);
  const gateNeeds = (g) => (g === 'h2' ? r.inboxCount ?? 0 : gateCounts?.[g]?.counts.needsAction ?? 0);
  // A gate's badge is work for a person (warn tint); an agent's is its state (running, or jobs waiting to run).
  function TabState({ tab }) {
    if (tab.kind === 'gate') {
      if (tab.id === 'h2' && lockedTabs) return <LockGlyph />;
      if (tab.id === 'h2' ? r.inboxCount == null : !gateCounts) return null;
      const n = gateNeeds(tab.id);
      return <span className={`rm-badge tnum${n ? ' is-attn' : ' is-zero'}`}>{n}<span className="sr-only"> {t('railNeedAction')}</span></span>;
    }
    if (tab.kind !== 'agent') return null;
    if (lockedTabs) return <LockGlyph />;
    const mine = jobs.filter((j) => j.agent === tab.id);
    if (mine.some((j) => j.status === 'running')) return <span className="rm-rail-run"><LoaderCircle size={14} className="rm-spin" aria-hidden /><span className="sr-only">{t('job_running')}</span></span>;
    const queued = mine.filter((j) => j.status === 'queued').length;
    return queued ? <span className="rm-badge"><Clock size={11} aria-hidden /><span className="tnum">{queued}</span><span className="sr-only"> {t('job_queued')}</span></span> : null;
  }
  const goQueue = (bucket) => (e) => { e.preventDefault(); if (section !== 'queue') window.location.hash = buildHash('review', 'queue', bucket ? { bucket } : undefined); else setQuery({ bucket, who: null }); };

  return (
    <div className="rm-room" data-stage={stageOf(section)}>
      <header className="rm-console" aria-label={t('roomStatusLabel')}>
        <div className="rm-seg"><span className="rm-mark" aria-hidden><RadioTower size={16} /></span><span className="rm-roomname rm-hide-lg">{t('roomTitle')}</span></div>
        <div className="rm-seg"><ConnState /></div>
        {!local && <div className="rm-seg"><span className="text-label">{t('analystAs', { who: analyst })}</span></div>}
        {!local && <div className="rm-seg"><ReadOnlyLine /></div>}
        {local && r.roomState !== 'A1' && <div className="rm-seg"><SignIn /></div>}
        <div className="rm-seg rm-seg-grow"><JobTicker titleOf={titleOf} /></div>
        <div className="rm-seg rm-seg-end">
          <button type="button" className="rm-cbtn rm-ghost rm-icon" onClick={onOpenSheet} aria-label={t('shortcuts')} title={`${t('shortcuts')} (?)`}><Keyboard size={16} aria-hidden /></button>
          {display}
          <button type="button" className="rm-cbtn rm-ghost" onClick={lock} aria-label={t('roomLock')} title={t('roomLock')}><Lock size={14} aria-hidden /><span className="rm-label-lg">{t('roomLock')}</span></button>
          <a className="rm-cbtn rm-ghost" href={returnHash()} aria-label={t('roomBack')} title={t('roomBack')}><ArrowLeft size={14} aria-hidden /><span className="rm-label-lg">{t('roomBack')}</span></a>
        </div>
      </header>

      <nav className="rm-rail" aria-label={t('roomSections')} ref={railRef}>
        <a className="rm-guide-link" href={buildHash('review', 'guide')} aria-current={section === 'guide' ? 'page' : undefined}>
          <BookOpen size={16} aria-hidden /><span>{t('roomGuide')}</span>
        </a>
        <ol className="rm-rail-list">
          {ROOM_TABS.map((s) => {
            const current = section === s.id ? 'page' : undefined;
            const name = t(s.key);
            let mark;
            if (s.kind === 'gate') mark = <span className={`rm-gmark${gateNeeds(s.id) ? ' is-todo' : ''}`} aria-hidden>{name.split(' · ')[0]}</span>;
            else { const Icon = s.kind === 'agent' ? AGENT_ICON[s.id] : s.kind === 'home' ? CalendarRange : HistoryIcon; mark = <span className={s.kind === 'agent' ? 'rm-persona-sm' : 'rm-rail-ico'} aria-hidden><Icon size={15} /></span>; }
            return (
              <li key={s.key} className={`rm-rail-item rm-kind-${s.kind}`} data-stage={stageOf(s.id)}>
                <a className="rm-rail-link" href={buildHash('review', s.id)} aria-current={current} title={s.does ? `${s.step}. ${t(s.does)} · ${name}` : name}>
                  {s.step ? <span className="rm-rail-step tnum" aria-hidden>{s.step}</span> : <span className="rm-rail-step" aria-hidden />}
                  {mark}
                  <span className="rm-rail-t">
                    <span className="rm-rail-name">{s.kind === 'gate' ? name.split(' · ').slice(1).join(' · ') || name : name}</span>
                    {s.step && <span className="rm-rail-sub">{s.kind === 'gate' ? t('railGate', { code: name.split(' · ')[0] }) : t(s.does)}</span>}
                    {s.step && <span className="sr-only">, {t('railStepOf', { n: s.step })}</span>}
                  </span>
                  <TabState tab={s} />
                </a>
              </li>
            );
          })}
        </ol>
        {counts && (
          <div className="rm-rail-sum">
            <a href={buildHash('review', 'queue')} onClick={goQueue(null)}>
              <span className="rm-big tnum">{counts.needsAction}</span>{t('railToSign')}
            </a>
            <span className="rm-sum-split">
              {counts.revised > 0 && <a href={buildHash('review', 'queue', { bucket: 'revised' })} onClick={goQueue('revised')}><span className="tnum">{counts.revised}</span> {t('bucket_revised')}</a>}
              <a href={buildHash('review', 'queue', { bucket: 'first' })} onClick={goQueue('first')}><span className="tnum">{counts.first}</span> {t('bucket_first')}</a>
              <a href={buildHash('review', 'queue', { bucket: 'second' })} onClick={goQueue('second')}><span className="tnum">{counts.second}</span> {t('bucket_second')}</a>
            </span>
          </div>
        )}
      </nav>

      <main id="main" tabIndex={-1} className="rm-main">
        {local && r.conn === 'offline' && <OfflineBanner />}
        {storageNote && (
          <div className="rm-strip-note"><Info size={14} aria-hidden /><span className="flex-1">{t('gateNoStorage')}</span>
            <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => setStorageNote(false)} aria-label={t('dismiss')}><X size={14} aria-hidden /></button>
          </div>
        )}
        {children}
      </main>
      <SiteFooter room />
      <div id="room-live" className="sr-only" aria-live="polite" aria-atomic="true">{message}</div>
    </div>
  );
}
