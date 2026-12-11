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

  if (!r.available) return <div className="state empty">{t('reviewOff')}</div>;
  const act = async (fn) => { setError(''); try { await fn(); await refresh(); } catch (e) { setError(e.message); } };

  return (
    <>
      <div className="mb-6"><h1 className="text-pagetitle text-ink">{t('navRuns')}</h1><p>{t('runsSub')}</p></div>
      {state.halted && <Alert>{t('proLimit')}</Alert>}
      {error && <Alert>{error}</Alert>}

      <section className="card" aria-labelledby="sec-fresh">
        <header className="mb-3 flex items-start gap-3"><div className="min-w-0 flex-1"><h3 className="text-card text-ink" id="sec-fresh">{t('freshRun')}</h3><p className="text-meta text-muted">{t('freshRunSub')}</p></div></header>
        <div className="review-buttons">
          {AGENTS.map(([agent, key]) => (
            <button key={agent} type="button" className="btn btn-sm btn-secondary" disabled={!r.ready || !!state.running || state.halted}
              onClick={() => act(() => r.post('/runs', { agent }))}><Play size={13} aria-hidden /> {t(key)}</button>
          ))}
        </div>
        {!r.ready && <p className="text-label text-muted">{t('reviewNeedsLogin')}</p>}
      </section>

      <section className="card" aria-labelledby="sec-jobs">
        <header className="mb-3 flex items-start gap-3"><div className="min-w-0 flex-1"><h3 className="text-card text-ink" id="sec-jobs">{t('jobQueue')}</h3></div></header>
        {state.jobs.length === 0 ? <p className="text-label text-muted">{t('noJobs')}</p> : (
          <ul className="job-list">
            {state.jobs.map((j) => (
              <li key={j.id} className={`job job-${j.status}`}>
                <div className="job-top">
                  <span className="tag tag-id">{j.id}</span>
                  <strong>{j.agent}</strong>
                  <span className="text-muted">{j.type === 'revise' ? j.item : t('freshRun')}</span>
                  <span className="tag">{t(`job_${j.status}`)}</span>
                  {j.duration_s != null && <span className="text-label text-muted tnum">{j.duration_s}s</span>}
                  <span className="flex-1" />
                  {j.status === 'queued' && (
                    <button type="button" className="btn btn-sm btn-secondary" disabled={!r.ready || !!state.running || state.halted} onClick={() => act(() => r.post(`/jobs/${j.id}/run`, {}))}>
                      <Play size={13} aria-hidden /> {t('runNow')}
                    </button>
                  )}
                </div>
                {j.note && <p className="text-label"><span className="text-muted">{j.requested_by}:</span> {j.note}</p>}
                {j.message && <p className="text-label text-muted">{j.message}</p>}
                {j.changed.length > 0 && <p className="text-label">{t('changedItems')}: {j.changed.join(', ')}</p>}
                {(j.status !== 'queued') && <details open={j.status === 'running'}><summary className="text-label">{t('logTail')}</summary><pre className="job-log">{j.log || '—'}</pre></details>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
