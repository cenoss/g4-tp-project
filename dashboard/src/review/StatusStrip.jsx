import { useEffect, useState } from 'react';
import { CircleCheck, CircleDot, CircleOff, Eye, Info, LoaderCircle, OctagonX, Play } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { jobSection } from '../lib/roomNav.js';
import { buildHash } from '../lib/route.js';
import { useReview } from './context.js';
import { JOB_LIMIT_S, elapsedTone, mmss } from './labels.jsx';

/** Seconds since `startedIso`, ticking once a second only while mounted (only rendered for a running job). */
export function useElapsed(startedIso) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  return startedIso ? Math.max(0, Math.floor((now - Date.parse(startedIso)) / 1000)) : 0;
}

/** MM:SS / 20:00 against the runner's timeout; warn after 15:00. aria-live off: it ticks every second. */
export function ElapsedMeter({ started, showBar = true }) {
  const { t } = useI18n();
  const sec = useElapsed(started);
  const pct = Math.min(100, (sec / JOB_LIMIT_S) * 100);
  return (
    <span className={`rm-elapsed${elapsedTone(sec) === 'warn' ? ' rm-warn' : ''}`} role="timer" aria-live="off" aria-label={t('jobElapsedLabel', { t: mmss(sec) })}>
      {showBar && <span className="rm-bar" aria-hidden><i style={{ width: `${pct}%` }} /></span>}
      <span aria-hidden>{mmss(sec)} / {mmss(JOB_LIMIT_S)}</span>
    </span>
  );
}

/** Connection segment: icon in the state colour, label in band ink (meaning never rests on hue alone). */
export function ConnState() {
  const { t } = useI18n();
  const r = useReview();
  let Icon = Eye, tint = 'rm-tint-ink', key = 'connPublished', spin = false;
  if (r.mode === 'local') {
    if (r.conn === 'probing') { Icon = LoaderCircle; tint = 'rm-tint-warn'; key = 'connChecking'; spin = true; }
    else if (r.conn === 'offline') { Icon = CircleOff; tint = 'rm-tint-danger'; key = 'connOffline'; }
    else if (r.session === 'signed_in') { Icon = CircleCheck; tint = 'rm-tint-good'; key = 'connOnline'; }
    else { Icon = CircleDot; tint = 'rm-tint-warn'; key = 'connSignedOut'; }
  }
  return (
    <span className="rm-conn" title={t(key)}>
      <Icon size={16} className={`${tint}${spin ? ' spin rm-spin' : ''}`} aria-hidden />
      <span className="rm-full">{t(key)}</span><span className="rm-short">{t(`${key}Short`)}</span>
    </span>
  );
}

/** The published site's reviewer segment: a plain line, not a control. */
export function ReadOnlyLine() {
  const { t } = useI18n();
  return (
    <span className="text-label" title={t('connPublishedNote')}>
      <span className="rm-full">{t('connPublishedNote')}</span>
      <span className="rm-short inline-flex items-center gap-1"><Info size={14} aria-hidden />{t('connPublishedNoteShort')}<span className="sr-only">: {t('connPublishedNote')}</span></span>
    </span>
  );
}

/** Jobs ticker: running job with its meter, queued count, idle, halted, or "on the local server". Links to Runs. */
export function JobTicker({ titleOf }) {
  const { t } = useI18n();
  const r = useReview();
  let body;
  if (r.mode !== 'local') body = <span className="rm-muted-c">{t('jobsLocalOnlyShort')}</span>;
  else if (r.roomState === 'A1') body = <span className="rm-muted-c">{t('jobsUnavailable')}</span>;
  else if (r.halted) body = <span className="inline-flex items-center gap-1.5 rm-tint-danger"><OctagonX size={15} aria-hidden /><span>{t('runsHalted')}</span></span>;
  else {
    const jobs = r.jobs ?? [];
    const running = jobs.find((j) => j.status === 'running');
    const queued = jobs.filter((j) => j.status === 'queued').length;
    if (running) {
      body = (
        <>
          <Play size={13} aria-hidden /><span className="rm-jobs-text">{t('job_running')}<span className="rm-hide-xl"> · {running.item ? titleOf(running.item) : r.agentName?.(running.agent)}</span></span>
          <span className="rm-hide-lg"><ElapsedMeter started={running.started} /></span>
          {queued > 0 && <span className="rm-muted-c">· {t('jobsQueuedN', { n: queued })}</span>}
        </>
      );
    } else if (queued) body = <span className="rm-jobs-text">{t('jobsQueuedIdle', { n: queued })}</span>;
    else body = <span className="rm-jobs-text">{t('jobsIdle')}</span>;
  }
  return (
    <a className="rm-jobs" href={buildHash('review', r.jobs?.find((j) => j.status === 'running') ? jobSection(r.jobs.find((j) => j.status === 'running')) : 'runs')}>
      <span className="rm-muted-c rm-hide-lg">{t('jobsLabel')}</span>{body}
    </a>
  );
}
