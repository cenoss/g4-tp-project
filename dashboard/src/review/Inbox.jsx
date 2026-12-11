import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, FolderInput, Play, RefreshCw, Save } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { ACTORS, RELEVANCE, SIGNALS } from '../lib/model.js';
import { Alert } from '../components/ui.jsx';
import { call } from './ReviewProvider.jsx';
import { useReview } from './context.js';

const EDITABLE = ['ok', 'note', 'fix_actor', 'fix_signal', 'fix_relevance', 'fix_responds_to'];
const FIX_LISTS = { fix_actor: ACTORS, fix_signal: SIGNALS, fix_relevance: RELEVANCE };
const keyOf = (r) => `${r.kind}:${r.id}`;
const answer = (v) => ({ y: 'y', yes: 'y', n: 'n', no: 'n' }[String(v ?? '').trim().toLowerCase()] ?? '');

/** Inbox: the staged rows waiting for a person (data_staging/review.csv): Keep or Drop, fixes, then apply. */
export default function Inbox() {
  const { t } = useI18n();
  const r = useReview();
  const [rows, setRows] = useState([]);
  const [edits, setEdits] = useState({}); // unsaved changes by row
  const [jobs, setJobs] = useState({ jobs: [], running: null });
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');

  const load = useCallback(() => call('/inbox').then((x) => { setRows(x.rows); setEdits({}); }, (e) => setError(e.message)), []);
  const poll = useCallback(() => call('/jobs').then(setJobs, () => {}), []);
  useEffect(() => { load(); poll(); const id = setInterval(poll, 2000); return () => clearInterval(id); }, [load, poll]);

  // A script that has just finished changed the files: reload the list (and, for apply-review, the site's data).
  const [was, setWas] = useState(null);
  useEffect(() => {
    if (was && jobs.running !== was) { load(); r.reload?.(); }
    setWas(jobs.running);
  }, [jobs.running]); // eslint-disable-line react-hooks/exhaustive-deps

  const value = (row, col) => edits[keyOf(row)]?.[col] ?? (col === 'ok' ? answer(row.ok) : row[col] ?? '');
  const set = (row, col, v) => { setSaved(''); setEdits((e) => ({ ...e, [keyOf(row)]: { ...e[keyOf(row)], [col]: v } })); };
  const dirty = Object.keys(edits).length;
  const scripts = useMemo(() => jobs.jobs.filter((j) => j.type === 'script'), [jobs.jobs]);
  const counts = useMemo(() => ({
    keep: rows.filter((x) => value(x, 'ok') === 'y').length, drop: rows.filter((x) => value(x, 'ok') === 'n').length,
  }), [rows, edits]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!r.available) return <div className="state empty">{t('reviewOff')}</div>;
  const act = async (fn) => { setError(''); try { await fn(); await poll(); } catch (e) { setError(e.message); } };
  const save = () => act(async () => {
    const body = rows.filter((x) => edits[keyOf(x)]).map((x) => ({ kind: x.kind, id: x.id, ...Object.fromEntries(EDITABLE.map((c) => [c, value(x, c)])) }));
    await r.post('/inbox/save', { rows: body });
    await load();
    setSaved(t('inboxSaved'));
  });
  const run = (script) => act(() => r.post('/scripts', { script, reviewer: r.reviewer }));
  const busy = !!jobs.running;
  const lastScript = scripts[0];

  return (
    <>
      <div className="mb-6"><h1 className="text-pagetitle text-ink">{t('navInbox')}</h1><p>{t('inboxSub')}</p></div>
      {error && <Alert>{error}</Alert>}

      <section className="card" aria-labelledby="sec-inbox-actions">
        <header className="mb-3 flex items-start gap-3"><div className="min-w-0 flex-1"><h3 className="text-card text-ink" id="sec-inbox-actions">{t('inboxSteps')}</h3><p className="text-meta text-muted">{t('inboxStepsSub')}</p></div></header>
        <div className="review-buttons">
          <button type="button" className="btn btn-sm btn-secondary" disabled={!r.ready || busy} onClick={() => run('collect')}><Download size={13} aria-hidden /> {t('collect')}</button>
          <button type="button" className="btn btn-sm btn-secondary" disabled={!r.ready || busy} onClick={() => run('load-inbox')}><FolderInput size={13} aria-hidden /> {t('loadInbox')}</button>
          <button type="button" className="btn btn-sm btn-secondary" disabled={!r.ready || busy} onClick={() => run('review')}><RefreshCw size={13} aria-hidden /> {t('refreshList')}</button>
          <button type="button" className="btn btn-sm btn-secondary" disabled={!r.ready || busy || r.reviewer !== 'Peter' || dirty > 0 || counts.keep + counts.drop === 0}
            title={r.reviewer !== 'Peter' ? t('onlyPeter') : dirty ? t('saveFirst') : undefined} onClick={() => run('apply-review')}>
            <Play size={13} aria-hidden /> {t('applyRows')} ({counts.keep} {t('keep')}, {counts.drop} {t('drop')})
          </button>
        </div>
        {!r.ready && <p className="text-label text-muted">{t('reviewNeedsLogin')}</p>}
        {r.ready && r.reviewer !== 'Peter' && <p className="text-label text-muted">{t('onlyPeter')}</p>}
        {lastScript && <p className="text-label"><strong>npm run {lastScript.script}</strong> · {t(`job_${lastScript.status}`)}{lastScript.message ? ` · ${lastScript.message}` : ''}</p>}
      </section>

      <section className="card" aria-labelledby="sec-inbox-rows">
        <header className="mb-3 flex items-start gap-3">
          <div className="min-w-0 flex-1"><h3 className="text-card text-ink" id="sec-inbox-rows">{t('stagedRows', { n: rows.length })}</h3></div>
          <button type="button" className="btn btn-sm btn-secondary" disabled={!r.ready || !dirty} onClick={save}><Save size={13} aria-hidden /> {t('saveChoices')}{dirty ? ` (${dirty})` : ''}</button>
          {saved && <span className="text-label text-muted">{saved}</span>}
        </header>
        {rows.length === 0 ? <p className="text-label text-muted">{t('inboxEmpty')}</p> : (
          <div className="table-wrap" tabIndex={0} style={{ maxHeight: 'none' }}>
            <table className="data">
              <thead><tr><th>{t('date')}</th><th>{t('inboxWho')}</th><th>{t('inboxWhat')}</th><th>{t('keepOrDrop')}</th><th>{t('inboxNote')}</th><th>{t('inboxFix')}</th></tr></thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={keyOf(row)}>
                    <td className="tnum">{row.date}</td>
                    <td className="wrap"><strong>{row.who}</strong><div className="text-label text-muted">{row.detail}</div></td>
                    <td className="wrap">{row.what}<div className="text-label"><a href={row.source_url} target="_blank" rel="noreferrer">{row.source_name}</a> · {t('tier')} {row.source_tier} · <span className="mono">{row.id}</span></div></td>
                    <td>
                      <select className="select" value={value(row, 'ok')} onChange={(e) => set(row, 'ok', e.target.value)} aria-label={`${row.id} ${t('keepOrDrop')}`}>
                        <option value="">—</option><option value="y">{t('keep')}</option><option value="n">{t('drop')}</option>
                      </select>
                    </td>
                    <td><input className="select" value={value(row, 'note')} onChange={(e) => set(row, 'note', e.target.value)} aria-label={`${row.id} ${t('inboxNote')}`} /></td>
                    <td className="wrap">
                      {row.kind === 'event' ? ['fix_actor', 'fix_signal', 'fix_relevance'].map((c) => (
                        <select key={c} className="select" value={value(row, c)} onChange={(e) => set(row, c, e.target.value)} aria-label={`${row.id} ${c}`}>
                          <option value="">{c}</option>{FIX_LISTS[c].map((v) => <option key={v} value={v}>{v}</option>)}
                        </select>
                      )).concat(
                        <input key="rt" className="select" placeholder="fix_responds_to" value={value(row, 'fix_responds_to')} onChange={(e) => set(row, 'fix_responds_to', e.target.value)} aria-label={`${row.id} fix_responds_to`} />,
                      ) : <span className="text-label text-muted">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
