import { useCallback, useEffect, useState } from 'react';
import { Play } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { Alert } from '../components/ui.jsx';
import { call } from './ReviewProvider.jsx';
import { useReview } from './context.js';

const AGENTS = [
  ['evidence-analyst', 'agentEvidence'],
  ['research-synthesist', 'agentSynthesist'],
  ['business-strategist', 'agentStrategist'],
];

/** Runs: the job queue and a fresh-run button per agent. Nothing starts by itself; every run is a click. */
export default function Runs() {
  const { t } = useI18n();
  const r = useReview();
  const [state, setState] = useState({ jobs: [], running: null, halted: false });
  const [error, setError] = useState('');
  const refresh = useCallback(() => call('/jobs').then(setState, (e) => setError(e.message)), []);
  useEffect(() => { refresh(); const id = setInterval(refresh, 2000); return () => clearInterval(id); }, [refresh]);

  // A finished revision changed the data: reload it once the job leaves "running".
  const [wasRunning, setWasRunning] = useState(null);
  useEffect(() => {
    if (wasRunning && state.running !== wasRunning) r.reload?.();
    setWasRunning(state.running);
  }, [state.running]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!r.available) return <div className="state">{t('reviewOff')}</div>;
  const act = async (fn) => { setError(''); try { await fn(); await refresh(); } catch (e) { setError(e.message); } };

  return (
    <>
      <div className="page-head"><h1>{t('navRuns')}</h1><p>{t('runsSub')}</p></div>
      {state.halted && <Alert>{t('proLimit')}</Alert>}
      {error && <Alert>{error}</Alert>}

      <section className="card" aria-labelledby="sec-fresh">
        <header className="card-head"><div className="card-head-text"><h3 id="sec-fresh">{t('freshRun')}</h3><p className="q">{t('freshRunSub')}</p></div></header>
        <div className="review-buttons">
          {AGENTS.map(([agent, key]) => (
            <button key={agent} type="button" className="icon-btn" disabled={!r.ready || !!state.running || state.halted}
              onClick={() => act(() => r.post('/runs', { agent }))}><Play size={13} aria-hidden /> {t(key)}</button>
          ))}
        </div>
        {!r.ready && <p className="muted small">{t('reviewNeedsLogin')}</p>}
      </section>

      <section className="card" aria-labelledby="sec-jobs">
        <header className="card-head"><div className="card-head-text"><h3 id="sec-jobs">{t('jobQueue')}</h3></div></header>
        {state.jobs.length === 0 ? <p className="muted small">{t('noJobs')}</p> : (
          <ul className="job-list">
            {state.jobs.map((j) => (
              <li key={j.id} className={`job job-${j.status}`}>
                <div className="job-top">
                  <span className="tag mono">{j.id}</span>
                  <strong>{j.agent}</strong>
                  <span className="muted">{j.type === 'revise' ? j.item : t('freshRun')}</span>
                  <span className={`tag job-status ${j.status}`}>{t(`job_${j.status}`)}</span>
                  {j.duration_s != null && <span className="muted small tnum">{j.duration_s}s</span>}
                  <span className="topbar-spacer" />
                  {j.status === 'queued' && (
                    <button type="button" className="icon-btn" disabled={!r.ready || !!state.running || state.halted} onClick={() => act(() => r.post(`/jobs/${j.id}/run`, {}))}>
                      <Play size={13} aria-hidden /> {t('runNow')}
                    </button>
                  )}
                </div>
                {j.note && <p className="small"><span className="muted">{j.requested_by}:</span> {j.note}</p>}
                {j.message && <p className="small muted">{j.message}</p>}
                {j.changed.length > 0 && <p className="small">{t('changedItems')}: {j.changed.join(', ')}</p>}
                {(j.status !== 'queued') && <details open={j.status === 'running'}><summary className="small">{t('logTail')}</summary><pre className="job-log">{j.log || '—'}</pre></details>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
