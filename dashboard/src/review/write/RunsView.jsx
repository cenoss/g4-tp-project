import { useMemo, useRef, useState } from 'react';
import { AlertTriangle, CircleCheck, CircleX, Clock, LoaderCircle, OctagonX, Play } from 'lucide-react';
import { useI18n } from '../../lib/i18n.jsx';
import { setQuery, useRoute } from '../../lib/route.js';
import { freshScope } from '../../lib/queue.js';
import { errorKey } from '../../lib/reviewErrors.js';
import { Button, State } from '../../components/ui.jsx';
import { useReview } from '../context.js';
import { ElapsedMeter } from '../StatusStrip.jsx';
import { mmss } from '../labels.jsx';
import { JobCard } from './DecisionPanel.jsx';
import PageHead from '../PageHead.jsx';

const AGENTS = ['evidence-analyst', 'research-synthesist', 'business-strategist'];
const ICON = { queued: Clock, running: LoaderCircle, done: CircleCheck, failed: CircleX, stopped_limit: OctagonX };

/** Agent jobs: fresh runs with their scope, the job list (listbox) and the selected job's detail. With `agent`, only that
 *  agent's (the Evidence Analyst's page also lists the inbox scripts); `embedded` drops the page heading. */
export default function RunsView({ items, titleOf, agent = null, embedded = false }) {
  const { t } = useI18n();
  const r = useReview();
  const route = useRoute();
  const listRef = useRef(null);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const all = r.jobs ?? [];
  const jobs = agent ? all.filter((j) => j.agent === agent || (agent === 'evidence-analyst' && j.agent === 'npm')) : all;
  const shown = agent ? [agent] : AGENTS;
  const selectedId = route.query.get('job');
  const selected = jobs.find((j) => j.id === selectedId) ?? jobs[0] ?? null;
  const running = all.find((j) => j.status === 'running'); // one job at a time, whoever's it is

  const scopes = useMemo(() => Object.fromEntries(AGENTS.map((a) => [a, freshScope(items, a)])), [items]);
  const scopeText = (a) => {
    const s = scopes[a];
    if (!s) return t('agentTagScope');
    const byKind = ['verdict', 'outlet', 'rec', 'brief'].map((k) => [k, s.filter((i) => i.kind === k).length]).filter(([, n]) => n > 0);
    return byKind.length ? t(s.length === 1 ? 'freshScopeOne' : 'freshScope', { n: s.length, what: byKind.map(([k, n]) => t(`scope_${k}`, { n })).join(', ') }) : t('freshScopeNone');
  };
  const runReason = r.halted ? 'lockHalted' : running ? 'lockRunningItem' : !r.canWrite ? (r.lockReason === 'pin_rejected' ? 'lockPinRejected' : 'lockSignedOut') : null;

  const fresh = async (agent) => {
    setBusy(agent); setError(null);
    try { const res = await r.freshRun(agent); if (res?.job) setQuery({ job: res.job.id }); }
    catch (err) { setError({ code: err.code ?? 'server_error', message: err.message }); }
    finally { setBusy(null); }
  };
  const onKey = (e) => {
    if (!jobs.length || e.metaKey || e.ctrlKey || e.altKey) return;
    const idx = Math.max(0, jobs.findIndex((j) => j.id === selected?.id));
    let next = null;
    if (e.key === 'ArrowDown' || e.key === 'j') next = jobs[Math.min(jobs.length - 1, idx + 1)];
    else if (e.key === 'ArrowUp' || e.key === 'k') next = jobs[Math.max(0, idx - 1)];
    else if (e.key === 'Home') next = jobs[0];
    else if (e.key === 'End') next = jobs.at(-1);
    else if (e.key === 'Enter') { e.preventDefault(); document.getElementById('rm-job-title')?.focus(); return; }
    if (next) { e.preventDefault(); setQuery({ job: next.id }); }
  };
  const line2 = (j) => (j.status === 'running' ? <ElapsedMeter started={j.started} showBar={false} /> : j.duration_s != null ? <span>{mmss(j.duration_s)}{j.changed?.length ? ` · ${t('changedN', { n: j.changed.length })}` : ''}</span> : null);
  const what = (j) => (j.item ? titleOf(j.item) : j.type === 'script' ? t(`script_${j.script}`) : t('jobFresh'));

  return (
    <div className={embedded ? 'flex flex-col gap-4' : 'rm-page'}>
      {!embedded && <PageHead eyebrow={t('roomEyebrowRecord')} title={t('roomAllRuns')} lead={t('runsLead')} />}
      <div className={embedded ? 'rm-run-card' : 'rm-section-pad !max-w-none border-b border-rule'}>
        {r.halted && <p className="alert" role="alert"><OctagonX size={16} aria-hidden /><span>{t('connHalted')}</span></p>}
        <div className="flex flex-col gap-2">
          <h2 className="text-meta font-semibold text-ink-2">{t(embedded ? 'runCheckDrafts' : 'freshRun')}</h2>
          <div className="rm-fresh">
            {shown.map((a) => (
              <Button key={a} variant={embedded ? 'primary' : undefined} onClick={() => fresh(a)} busy={busy === a} disabled={!!runReason || !!busy} aria-describedby="rm-fresh-why">
                <span className="inline-flex items-center gap-1.5 font-medium">{busy !== a && <Play size={14} aria-hidden />}{embedded ? t('runNow') : r.agentName?.(a)}</span>
                <span className="rm-scope-l">{scopeText(a)}</span>
              </Button>
            ))}
          </div>
          <p id="rm-fresh-why" className="text-label text-muted">{runReason ? t(runReason, { item: running ? what(running) : '' }) : t('freshNote')}</p>
          {error && <p className="rm-err" role="alert"><AlertTriangle size={14} aria-hidden />{t(errorKey(error.code))}</p>}
        </div>
      </div>
      {!jobs.length ? (
        <div className={embedded ? '' : 'rm-section-pad'}><State kind="empty">{t('jobsEmpty')}</State></div>
      ) : (
        <div className={embedded ? 'rm-panes rm-panes-embedded' : 'rm-panes flex-1 min-h-0'}>
          <section className="rm-pane" aria-labelledby="rm-jobs-h">
            <div className="rm-pane-head"><h2 id="rm-jobs-h" className="rm-pane-title">{t('jobQueue')}</h2></div>
            <div className="rm-pane-body">
              <div ref={listRef} role="listbox" tabIndex={0} className="rm-listbox" aria-labelledby="rm-jobs-h" aria-activedescendant={selected ? `rm-job-${selected.id}` : undefined} onKeyDown={onKey}>
                {jobs.map((j) => {
                  const Icon = ICON[j.status] ?? Clock;
                  return (
                    <div key={j.id} id={`rm-job-${j.id}`} role="option" aria-selected={j.id === selected?.id} className={`rm-qrow${j.id === selected?.id ? ' rm-active' : ''}`} onClick={() => setQuery({ job: j.id })}>
                      <span className="rm-l1"><Icon size={14} className={j.status === 'running' ? 'rm-spin' : undefined} aria-hidden /><span className="rm-t">{t(`job_${j.status}`)} · {r.agentName?.(j.agent)} · {what(j)}</span></span>
                      <span />
                      <span className="rm-l2">{line2(j)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
          <section className="rm-pane" aria-labelledby="rm-job-title">
            {selected && (
              <div className="rm-pane-body"><div className="rm-section-pad">
                <h2 id="rm-job-title" tabIndex={-1} className="text-h3 font-semibold">{t('jobHeading', { id: selected.id, agent: r.agentName?.(selected.agent), what: what(selected) })}</h2>
                <JobCard job={selected} titleOf={titleOf} full />
              </div></div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
