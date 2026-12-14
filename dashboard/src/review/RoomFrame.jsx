import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CircleOff, Copy, Info, Keyboard, Lock, RadioTower, RotateCw, X } from 'lucide-react';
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
import { AGENT_IDS, ROOM_TABS } from '../lib/roomNav.js';


function Count({ n }) {
  return <span className={`rm-count tnum${n === 0 ? ' rm-zero' : ''}`}>{n}</span>;
}
function LockGlyph() {
  const { t } = useI18n();
  return <span className="rm-count"><Lock size={11} aria-hidden /><span className="sr-only">{t('localOnlySr')}</span></span>;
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
  const agentJobs = (a) => jobs.filter((j) => j.agent === a && (j.status === 'running' || j.status === 'queued')).length;
  const goQueue = (bucket) => (e) => { e.preventDefault(); if (section !== 'queue') window.location.hash = buildHash('review', 'queue', bucket ? { bucket } : undefined); else setQuery({ bucket, who: null }); };

  return (
    <div className="rm-room">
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

      <nav className="rm-nav" aria-label={t('roomSections')}>
        {ROOM_TABS.map((s, i) => {
          let count = null;
          if (s.id === 'h2') count = lockedTabs ? <LockGlyph /> : r.inboxCount != null ? <Count n={r.inboxCount} /> : null;
          if (s.id === 'h3' || s.id === 'h4') count = gateCounts ? <Count n={gateCounts[s.id].counts.needsAction} /> : null;
          if (AGENT_IDS.includes(s.id)) count = lockedTabs ? <LockGlyph /> : r.jobs ? <Count n={agentJobs(s.id)} /> : null;
          const opens = s.group && s.group !== ROOM_TABS[i - 1]?.group;
          return (
            <span key={s.key} className={`rm-nav-item${opens ? ' rm-nav-opens' : ''}`}>
              {opens && <span className="rm-nav-group" aria-hidden>{t(s.group === 'gates' ? 'roomGates' : 'roomAgents')}</span>}
              <a className="tab" href={buildHash('review', s.id)} aria-current={section === s.id ? 'page' : undefined}>
                {t(s.key)}{count}
              </a>
            </span>
          );
        })}
        {counts && (
          <div className="rm-summary">
            <a className="btn btn-ghost btn-sm" href={buildHash('review', 'queue')} onClick={goQueue(null)}>
              <span className="rm-big tnum">{counts.outstanding}</span><span>{t('outstandingSignoffsLabel')}</span>
            </a>
            <a className="btn btn-ghost btn-sm rm-sum-extra" href={buildHash('review', 'queue', { bucket: 'first' })} onClick={goQueue('first')}><span className="tnum">{counts.first}</span> {t('bucket_first')}</a>
            <a className="btn btn-ghost btn-sm rm-sum-extra" href={buildHash('review', 'queue', { bucket: 'second' })} onClick={goQueue('second')}><span className="tnum">{counts.second}</span> {t('bucket_second')}</a>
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
      <div id="room-live" className="sr-only" aria-live="polite" aria-atomic="true">{message}</div>
    </div>
  );
}
