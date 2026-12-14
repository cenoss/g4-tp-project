import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { AlertTriangle, Bot, Check, CircleCheck, CircleMinus, CircleX, Clock, Info, LoaderCircle, Lock, LogIn, MessageSquareWarning, OctagonX, Play, X } from 'lucide-react';
import { useI18n } from '../../lib/i18n.jsx';
import { itemHash, jobSection } from '../../lib/roomNav.js';
import { buildHash } from '../../lib/route.js';
import { dockFor } from '../../lib/reviewConn.js';
import { errorKey } from '../../lib/reviewErrors.js';
import { Button, Disclosure } from '../../components/ui.jsx';
import { useReview } from '../context.js';
import { ElapsedMeter } from '../StatusStrip.jsx';
import { openSignIn } from './SignIn.jsx';

const ICONS = { info: Info, lock: Lock, check: CircleCheck, bot: Bot, login: LogIn, eye: Info };
const notes = new Map(); // draft notes per item and action, kept in memory for the session (02 §6.2, G8)
const noteKey = (id, action) => `${id}|${action}`;

function ErrorAlert({ error, alertRef }) {
  const { t } = useI18n();
  if (!error) return null;
  return (
    <div className="alert flex-col !items-start" role="alert">
      <p ref={alertRef} tabIndex={-1} className="flex items-start gap-2"><AlertTriangle size={16} className="flex-none mt-0.5" aria-hidden />{t(errorKey(error.code))}</p>
      {error.message && <Disclosure summary={t('errDetail')}><code className="text-label break-all">{error.message}</code></Disclosure>}
    </div>
  );
}

/** Inline note form for Reject and Request changes; replaces the button row. */
function NoteForm({ item, action, onCancel, onDone }) {
  const { t } = useI18n();
  const r = useReview();
  const [text, setText] = useState(() => notes.get(noteKey(item.id, action)) ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const area = useRef(null);
  const alertRef = useRef(null);
  useEffect(() => { area.current?.focus(); }, []);
  useEffect(() => { if (error) alertRef.current?.focus(); }, [error]);
  const n = item.approvals.length;
  const reject = action === 'reject';
  const agent = r.agentName?.(item.owner) ?? item.owner;
  const blocked = !r.canWrite;
  const label = reject ? t('rejectReasonRequired') : t('changeNoteFor', { agent });
  const submitLabel = reject ? t('rejectItem', { item: item.key }) : n ? t(n === 1 ? 'clearAndRequest' : 'clearNAndRequest', { n }) : t('requestChanges');

  const submit = async (e) => {
    e?.preventDefault();
    if (!text.trim() || busy || blocked) return;
    setBusy(true); setError(null);
    try {
      await r.decide(item.id, action, text.trim());
      notes.delete(noteKey(item.id, action));
      onDone(action);
    } catch (err) {
      setError({ code: err.code ?? 'server_error', message: err.message });
      setBusy(false);
    }
  };
  const onKey = (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); submit(); }
    else if (e.key === 'Escape' && !busy) { e.preventDefault(); e.stopPropagation(); onCancel(); }
  };
  return (
    <form className="rm-dock-form" onSubmit={submit} onKeyDown={onKey} aria-busy={busy || undefined} aria-labelledby="rm-form-title">
      <p id="rm-form-title" className="text-meta font-semibold">{reject ? t('rejectTitle', { item: item.key }) : t('changesTitle', { item: item.key })}</p>
      {!reject && n > 0 && <p className="notice !py-2" role="note"><AlertTriangle size={14} aria-hidden /><span>{t('confirmClearSignoffs', { n, names: item.approvals.join(', ') })}</span></p>}
      <label htmlFor="rm-note" className="field-label">{label}</label>
      <textarea id="rm-note" ref={area} className="input" rows={3} value={text} readOnly={busy}
        onChange={(e) => { setText(e.target.value); notes.set(noteKey(item.id, action), e.target.value); }} aria-describedby="rm-form-hint" />
      <ErrorAlert error={error} alertRef={alertRef} />
      <div className="rm-dock-row">
        <Button type="submit" size="sm" variant={reject ? 'secondary' : 'primary'} className={reject ? 'rm-btn-danger' : undefined} busy={busy} disabled={!text.trim() || blocked}>
          {busy ? t('sending') : submitLabel}<kbd className="kbd rm-kbd" aria-hidden>⌘↵</kbd>
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel} disabled={busy}>{t('cancel')}<kbd className="kbd rm-kbd" aria-hidden>Esc</kbd></Button>
      </div>
      <p id="rm-form-hint" className="rm-dock-line">
        {blocked ? <><Lock size={14} aria-hidden />{t(r.conn === 'offline' ? 'noteKeptOffline' : 'noteKeptSignIn')}</> : !text.trim() ? <><Info size={14} aria-hidden />{t('writeNoteFirst')}</> : null}
      </p>
    </form>
  );
}

/** The decision dock at the bottom of the inspector (dev, server answering). */
export default function DecisionPanel({ item, apiRef, onDecided, getOrder }) {
  const { t } = useI18n();
  const r = useReview();
  const [form, setForm] = useState(null); // 'reject' | 'request_changes'
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const row = useRef(null);
  const alertRef = useRef(null);
  const dock = dockFor(item, { reviewer: r.reviewer, lock: r.lockReason, jobs: r.jobs });
  useEffect(() => { setForm(null); setError(null); }, [item.id]);
  useEffect(() => { if (error) alertRef.current?.focus(); }, [error]);

  const approve = async () => {
    if (busy) return;
    const order = getOrder?.();
    setBusy(true); setError(null);
    try {
      await r.decide(item.id, 'approve');
      onDecided?.({ id: item.id, action: 'approve', order });
    } catch (err) { setError({ code: err.code ?? 'server_error', message: err.message }); }
    finally { setBusy(false); }
  };
  const done = (action) => { setForm(null); onDecided?.({ id: item.id, action, order: getOrder?.() }); };
  const state = { approve: dock.approve, request_changes: dock.changes, reject: dock.reject };

  useImperativeHandle(apiRef, () => ({
    /** A queue key (a/c/r). Returns null when it acted, else the reason it could not ({ key, vars }, the dock's line 2). */
    act(action) {
      const why = dock.line ?? { key: 'lockPublished' };
      if (dock.mode !== 'buttons' || busy || state[action] !== 'on') return why;
      if (action === 'approve') approve(); else setForm(action);
      return null;
    },
    /** Enter on a row: focus the first enabled dock action. */
    focusFirst() {
      const b = row.current?.querySelector('button:not([disabled])');
      if (b) { b.focus(); return true; }
      return false;
    },
  }));

  if (dock.mode !== 'buttons') return null;
  const LineIcon = ICONS[dock.line?.icon] ?? Info;
  return (
    <div className="rm-dock" role="region" aria-label={t('dockLabel')}>
      {form ? <NoteForm item={item} action={form} onCancel={() => setForm(null)} onDone={done} /> : (
        <>
          <div className="rm-dock-row" ref={row}>
            {dock.approve !== 'hidden' && (
              <Button size="sm" className="rm-btn-approve" onClick={approve} busy={busy} disabled={dock.approve !== 'on' || !r.canWrite} aria-describedby="rm-dock-line" aria-keyshortcuts="a">
                {!busy && <Check size={14} aria-hidden />}{busy ? t('sending') : t('approve')}<kbd className="kbd rm-kbd" aria-hidden>a</kbd>
              </Button>
            )}
            {dock.changes !== 'hidden' && (
              <Button size="sm" className="rm-btn-changes" onClick={() => setForm('request_changes')} disabled={dock.changes !== 'on' || !r.canWrite || busy} aria-describedby="rm-dock-line" aria-keyshortcuts="c">
                <MessageSquareWarning size={14} aria-hidden />{t('requestChanges')}<kbd className="kbd rm-kbd" aria-hidden>c</kbd>
              </Button>
            )}
            <span className="rm-dock-spacer" />
            {dock.reject !== 'hidden' && (
              <>
                <span className="rm-divider" aria-hidden />
                <Button size="sm" className="rm-btn-danger" onClick={() => setForm('reject')} disabled={dock.reject !== 'on' || !r.canWrite || busy} aria-describedby="rm-dock-line" aria-keyshortcuts="r">
                  <X size={14} aria-hidden />{t('reject')}<kbd className="kbd rm-kbd" aria-hidden>r</kbd>
                </Button>
              </>
            )}
          </div>
          {dock.line && (
            <p id="rm-dock-line" className="rm-dock-line">
              <LineIcon size={14} aria-hidden /><span>{t(dock.line.key, dock.line.vars)}</span>
              {dock.line.signIn && <Button variant="link" size="sm" className="!h-auto !p-0" onClick={openSignIn}>{t('signIn')}</Button>}
            </p>
          )}
          <ErrorAlert error={error} alertRef={alertRef} />
        </>
      )}
    </div>
  );
}

const STATUS = {
  queued: { Icon: Clock, key: 'job_queued' },
  running: { Icon: LoaderCircle, key: 'job_running', spin: true },
  done: { Icon: CircleCheck, key: 'job_done', cls: 'rm-good' },
  failed: { Icon: CircleX, key: 'job_failed', cls: 'rm-danger' },
  stopped_limit: { Icon: OctagonX, key: 'job_stopped_limit', cls: 'rm-danger' },
};

/** One job card (inspector Revision section and the Runs detail share it). */
export function JobCard({ job, titleOf, full = false }) {
  const { t } = useI18n();
  const r = useReview();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const statusRef = useRef(null);
  const wasMine = useRef(false);
  const running = r.jobs?.find((j) => j.status === 'running');
  const revisedDone = job.status === 'done' && job.type === 'revise';
  const s = revisedDone ? (job.changed?.length ? { Icon: CircleCheck, key: 'jobRevised', cls: 'rm-good' } : { Icon: CircleMinus, key: 'jobNoChange' }) : STATUS[job.status] ?? STATUS.queued;
  useEffect(() => { if (wasMine.current && job.status === 'running') { statusRef.current?.focus(); wasMine.current = false; } }, [job.status]);

  const run = async () => {
    setBusy(true); setError(null);
    try { wasMine.current = true; await r.runJob(job.id); }
    catch (err) { wasMine.current = false; setError({ code: err.code ?? 'server_error', message: err.message }); }
    finally { setBusy(false); }
  };
  const runReason = r.halted ? 'lockHalted' : running && running.id !== job.id ? 'lockRunningItem' : !r.canWrite ? (r.lockReason === 'pin_rejected' ? 'lockPinRejected' : 'lockSignedOut') : null;
  const agent = r.agentName?.(job.agent) ?? job.agent;
  const what = job.item ? titleOf?.(job.item) ?? job.item : job.type === 'script' ? t(`script_${job.script}`) : t('jobFresh');

  return (
    <div className="rm-job">
      <div className="rm-job-top">
        <span ref={statusRef} tabIndex={-1} className={`rm-job-status ${s.cls ?? ''}`}><s.Icon size={15} className={s.spin ? 'rm-spin' : undefined} aria-hidden />{t(s.key)}</span>
        <span className="text-label text-ink-2">{agent} · {what}</span>
        <span className="rm-id text-muted">{t('jobShort', { id: job.id })}</span>
        <span className="rm-job-act">
          {job.status === 'queued' && <Button size="sm" onClick={run} busy={busy} disabled={!!runReason} aria-describedby={runReason ? `rm-why-${job.id}` : undefined}><Play size={14} aria-hidden />{t('runNow')}</Button>}
          {job.status === 'running' && <ElapsedMeter started={job.started} />}
          {revisedDone && job.changed?.length > 0 && !full && <Button size="sm" onClick={() => document.getElementById('rm-insp-title')?.focus()}>{t('reReviewNow')}</Button>}
          {job.status === 'failed' && !full && <a className="btn btn-link btn-sm" href={buildHash('review', jobSection(job), { job: job.id })}>{t('openInRuns')}</a>}
        </span>
      </div>
      {job.note && <p className="text-meta text-ink-2">{t('jobAsked', { who: job.requested_by, note: job.note })}</p>}
      {job.status === 'queued' && <p className="text-label text-muted">{runReason ? <span id={`rm-why-${job.id}`}>{t(runReason, { item: running ? titleOf?.(running.item) ?? r.agentName?.(running.agent) : '' })}</span> : t('jobNothingRuns')}</p>}
      {job.status === 'stopped_limit' && <p className="text-label rm-danger">{t('connHalted')}</p>}
      {job.status === 'failed' && job.message && <Disclosure summary={t('errDetail')}><code className="text-label break-all">{job.message}</code></Disclosure>}
      {job.status === 'done' && job.changed?.length > 0 && (
        <p className="text-label text-ink-2">{t('changedItems')}: {job.changed.map((id, i) => <span key={id}>{i > 0 && ', '}<a href={itemHash(id)}>{titleOf?.(id) ?? id}</a></span>)}</p>
      )}
      {error && <ErrorAlert error={error} />}
      {full ? (
        job.log ? <pre className="rm-log rm-log-full" role="log" aria-live="off" tabIndex={0} aria-label={t('logFor', { id: job.id })}>{job.log}</pre> : null
      ) : (job.status === 'running' || job.status === 'failed') && job.log ? (
        <Disclosure summary={t('liveLog')}><pre className="rm-log" role="log" aria-live="off" tabIndex={0} aria-label={t('logFor', { id: job.id })}>{job.log}</pre></Disclosure>
      ) : null}
    </div>
  );
}

/** The inspector's jobs for one item: open ones first, then the most recent finished one. */
export function ItemJobs({ item, titleOf }) {
  const r = useReview();
  const jobs = (r.jobs ?? []).filter((j) => j.item === item.id);
  const open = jobs.filter((j) => j.status === 'queued' || j.status === 'running');
  const shown = open.length ? open : jobs.slice(0, 1);
  if (!shown.length) return null;
  return <div className="flex flex-col gap-2">{shown.map((j) => <JobCard key={j.id} job={j} titleOf={titleOf} />)}</div>;
}
