import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronRight, Download, FilePlus, FolderInput, Play, RefreshCw, Save, Trash2, Upload } from 'lucide-react';
import { useI18n } from '../../lib/i18n.jsx';
import { ACTORS, RELEVANCE, SIGNALS } from '../../lib/model.js';
import { EDITABLE, answer, applySummary, clearSent, dirtyCount, mergeAfterReload, rowKey, setEdit, valueOf } from '../../lib/inboxDraft.js';
import { errorKey } from '../../lib/reviewErrors.js';
import { Button, FilterChip, State } from '../../components/ui.jsx';
import { useReview } from '../context.js';
import { ElapsedMeter } from '../StatusStrip.jsx';
import Dialog from './Dialog.jsx';
import ManualRecordDialog from './ManualRecordDialog.jsx';
import UploadInboxDialog from './UploadInboxDialog.jsx';

const DRAFT_KEY = 'psd.review.inbox.v1';
// With the hosted API, Load inbox is an upload (UploadInboxDialog); the local review server still runs the script.
const SCRIPTS = [['collect', Download], ['load-inbox', FolderInput], ['review', RefreshCw]];
const FILTERS = ['all', 'undecided', 'keep', 'drop', 'fixed'];
const FIX_LABEL = { actor: 'fixActor', signal: 'fixSignal', relevance: 'fixRelevance' };
const readDraft = () => { try { return JSON.parse(sessionStorage.getItem(DRAFT_KEY)) ?? {}; } catch { return {}; } };
const writeDraft = (e) => { try { if (Object.keys(e).length) sessionStorage.setItem(DRAFT_KEY, JSON.stringify(e)); else sessionStorage.removeItem(DRAFT_KEY); } catch { /* storage unavailable */ } };

/** The H2 inbox: Keep/Drop staged rows, fixes, scripts, and Peter's Apply. Unsaved edits survive reloads and scripts. */
export default function InboxView() {
  const { t, actor } = useI18n();
  const r = useReview();
  const [rows, setRows] = useState(null);
  const [edits, setEdits] = useState(readDraft);
  const [loadError, setLoadError] = useState(null);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('all');
  const [kind, setKind] = useState(null);
  const [active, setActive] = useState(0);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(null); // 'apply' | 'discard'
  const [adding, setAdding] = useState(false);
  const [uploading, setUploading] = useState(false);
  const gridRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const x = await r.loadInbox();
      setRows(x.rows ?? []);
      setLoadError(null);
      setEdits((e) => {
        const m = mergeAfterReload(e, x.rows ?? []);
        if (m.dropped) r.announce(t('inboxDropped', { n: m.dropped }));
        return m.edits;
      });
      r.setInboxCount?.((x.rows ?? []).filter((row) => answer(row.ok) === '').length);
    } catch (err) { setLoadError(err.code ?? 'server_error'); }
  }, [r.loadInbox]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load, r.inboxEpoch]);
  useEffect(() => { writeDraft(edits); }, [edits]);

  const dirty = dirtyCount(edits);
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const all = rows ?? [];
  const decision = (row) => answer(valueOf(row, 'ok', edits));
  const hasFix = (row) => ['fix_actor', 'fix_signal', 'fix_relevance', 'fix_responds_to'].some((c) => valueOf(row, c, edits).trim());
  const visible = useMemo(() => all.filter((row) => (!kind || row.kind === kind) && (
    filter === 'all' || (filter === 'undecided' && !decision(row)) || (filter === 'keep' && decision(row) === 'y') || (filter === 'drop' && decision(row) === 'n') || (filter === 'fixed' && hasFix(row))
  )), [all, edits, filter, kind]); // eslint-disable-line react-hooks/exhaustive-deps
  const counts = useMemo(() => ({
    all: all.length, undecided: all.filter((x) => !decision(x)).length, keep: all.filter((x) => decision(x) === 'y').length,
    drop: all.filter((x) => decision(x) === 'n').length, fixed: all.filter(hasFix).length,
    event: all.filter((x) => x.kind === 'event').length, figure: all.filter((x) => x.kind === 'figure').length,
  }), [all, edits]); // eslint-disable-line react-hooks/exhaustive-deps
  const summary = useMemo(() => applySummary(all, edits), [all, edits]);
  const set = (row, col, v) => setEdits((e) => setEdit(e, row, col, v));

  const save = async () => {
    if (!dirty || saving) return;
    const sent = Object.fromEntries(Object.entries(edits).map(([k, cols]) => [k, { ...cols }]));
    const body = all.filter((x) => sent[rowKey(x)]).map((x) => ({ kind: x.kind, id: x.id, ...Object.fromEntries(EDITABLE.map((c) => [c, valueOf(x, c, edits)])) }));
    setSaving(true); setError(null);
    try {
      await r.saveInbox(body);
      setEdits((e) => clearSent(e, sent));
      await load();
      r.announce(t('inboxSavedN', { n: body.length }));
    } catch (err) { setError({ code: err.code ?? 'server_error', message: err.message }); }
    finally { setSaving(false); }
  };
  const run = async (script) => {
    setError(null);
    try { await r.runScript(script); } catch (err) { setError({ code: err.code ?? 'server_error', message: err.message }); }
  };

  // ⌘/Ctrl S anywhere in the Inbox section saves.
  useEffect(() => {
    const onKey = (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const onGridKey = (e) => {
    if (e.target !== gridRef.current || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
    const row = visible[active];
    const k = e.key;
    if (k === 'ArrowDown' || k === 'j') { e.preventDefault(); setActive((i) => Math.min(visible.length - 1, i + 1)); }
    else if (k === 'ArrowUp' || k === 'k') { e.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
    else if (k === 'Home') { e.preventDefault(); setActive(0); }
    else if (k === 'End') { e.preventDefault(); setActive(visible.length - 1); }
    else if (!row || !r.canWrite) return;
    else if (k === 'y' || k === 'n' || k === 'u') { e.preventDefault(); set(row, 'ok', k === 'u' ? '' : k); }
    else if (k === 'e' || k === 'Enter') { e.preventDefault(); setEditing(rowKey(row)); }
  };
  useEffect(() => { document.getElementById(`rm-irow-${active}`)?.scrollIntoView({ block: 'nearest' }); }, [active]);

  const running = (r.jobs ?? []).find((j) => j.status === 'running' && j.type === 'script');
  const lastScript = (r.jobs ?? []).find((j) => j.type === 'script');
  const scriptReason = r.halted ? 'lockHalted' : dirty ? 'inboxBlocked' : (r.jobs ?? []).some((j) => j.status === 'running') ? 'lockRunning' : !r.canWrite ? (r.lockReason === 'pin_rejected' ? 'lockPinRejected' : 'lockSignedOut') : null;
  const isPeter = r.reviewer === 'Peter';
  const applyReason = scriptReason ?? (summary.keep + summary.drop === 0 ? 'applyNothing' : null);

  if (loadError) return <div className="rm-section-pad"><State kind="error" action={<Button size="sm" onClick={load}>{t('retry')}</Button>}>{t(errorKey(loadError))}</State></div>;

  return (
    <div className="rm-full-pane flex flex-col">
      <div className="rm-section-pad !max-w-none !pb-3">
        <h1 className="text-h2 font-semibold"><span className="sr-only">{t('roomTitle')}: </span>{t('roomInbox')}</h1>
        <p className="text-meta text-ink-2">{t('inboxLead')}</p>
      </div>
      <div className="rm-toolbar">
        <div className="rm-chips" role="group" aria-label={t('inboxFilter')}>
          {FILTERS.map((f) => <FilterChip key={f} pressed={filter === f} count={counts[f]} onClick={() => { setFilter(f); setActive(0); }}>{t(`inboxF_${f}`)}</FilterChip>)}
        </div>
        <span className="rm-divider" aria-hidden />
        <div className="rm-chips" role="group" aria-label={t('inboxKind')}>
          {['event', 'figure'].map((k) => <FilterChip key={k} pressed={kind === k} count={counts[k]} onClick={() => { setKind(kind === k ? null : k); setActive(0); }}>{t(`inboxK_${k}`)}</FilterChip>)}
        </div>
      </div>
      <div className="rm-toolbar">
        <span className="text-label text-ink-2">{t('inboxScripts')}</span>
        {SCRIPTS.filter(([s]) => !(r.canUpload && s === 'load-inbox')).map(([s, Icon]) => <Button key={s} size="sm" onClick={() => run(s)} disabled={!!scriptReason} aria-describedby="rm-inbox-why"><Icon size={14} aria-hidden />{t(`script_${s}`)}</Button>)}
        {r.canUpload && <Button size="sm" onClick={() => setUploading(true)} disabled={!!scriptReason}><Upload size={14} aria-hidden />{t('uploadOpen')}</Button>}
        {r.canAddManual && <Button size="sm" onClick={() => setAdding(true)} disabled={!r.canWrite}><FilePlus size={14} aria-hidden />{t('manualOpen')}</Button>}
        {running && <span className="inline-flex items-center gap-2 text-label">{t(`script_${running.script}`)} · {t('job_running')} <ElapsedMeter started={running.started} showBar={false} /><span className="text-muted">npm run {running.script}</span></span>}
        {!running && lastScript && <span className="text-label text-ink-2">{t(`script_${lastScript.script}`)} · {t(`job_${lastScript.status}`)}</span>}
        <span className="rm-dock-spacer" />
        {dirty > 0 && (
          <>
            <Button size="sm" className="rm-btn-danger" onClick={() => setConfirm('discard')} disabled={saving}><Trash2 size={14} aria-hidden />{t('inboxDiscardN', { n: dirty })}</Button>
            <Button size="sm" variant="primary" onClick={save} busy={saving} disabled={!r.canWrite}><Save size={14} aria-hidden />{t('saveChoices')} ({dirty})<kbd className="kbd rm-kbd" aria-hidden>⌘S</kbd></Button>
          </>
        )}
        {isPeter
          ? <Button size="sm" onClick={() => setConfirm('apply')} disabled={!!applyReason} aria-describedby="rm-inbox-why"><Play size={14} aria-hidden />{t('applyRowsDots')}</Button>
          : <span className="text-label text-muted">{t('onlyPeterLine')}</span>}
      </div>
      {(scriptReason || (isPeter && applyReason) || error) && (
        <div className="rm-strip-note" id="rm-inbox-why">
          {error ? <span className="rm-err" role="alert"><AlertTriangle size={14} aria-hidden />{t(errorKey(error.code))}</span>
            : <span className={scriptReason === 'inboxBlocked' ? 'rm-warn-ink inline-flex gap-1.5 items-start' : 'inline-flex gap-1.5 items-start'}><AlertTriangle size={14} aria-hidden />{t(scriptReason ?? applyReason, { n: dirty, item: '' })}</span>}
        </div>
      )}

      {rows === null ? <div className="rm-section-pad"><State kind="loading" /></div>
        : !all.length ? <div className="rm-section-pad"><State kind="empty">{t('inboxEmptyLong')}</State></div>
          : !visible.length ? <div className="rm-section-pad"><State kind="filtered" action={<Button size="sm" onClick={() => { setFilter('all'); setKind(null); }}>{t('clearFilter')}</Button>}>{t('inboxNoMatch')}</State></div>
            : (
              <div ref={gridRef} role="grid" tabIndex={0} className="rm-grid" aria-label={t('stagedRows', { n: visible.length })} aria-rowcount={visible.length + 1}
                aria-activedescendant={`rm-irow-${active}`} onKeyDown={onGridKey}>
                <div role="row" className="rm-ihead" aria-rowindex={1}>
                  <span role="columnheader" className="rm-idate">{t('date')}</span><span role="columnheader">{t('inboxWho')}</span><span role="columnheader">{t('inboxWhat')}</span><span role="columnheader">{t('keepOrDrop')}</span>
                </div>
                {visible.map((row, i) => {
                  const k = rowKey(row);
                  const d = decision(row);
                  const edited = !!edits[k];
                  const open = editing === k;
                  return (
                    <div key={k} id={`rm-irow-${i}`} role="row" aria-rowindex={i + 2} aria-selected={i === active} className={`rm-irow${i === active ? ' rm-active' : ''}${edited ? ' rm-edited' : ''}`} onClick={() => setActive(i)}>
                      <span role="gridcell" className="rm-idate tnum text-label">{row.date}</span>
                      <span role="gridcell" className="min-w-0"><strong className="text-ink">{actor(row.who) ?? row.who}</strong>{row.detail && <span className="block text-label text-muted">{row.detail}</span>}</span>
                      <span role="gridcell" className="min-w-0 text-meta">{row.what}
                        <span className="block text-label text-muted">{row.source_url ? <a href={row.source_url} target="_blank" rel="noreferrer" tabIndex={-1}>{row.source_name}</a> : row.source_name} · {t('tier')} {row.source_tier} · <span className="rm-id">{row.id}</span></span>
                      </span>
                      <span role="gridcell" className="flex items-center gap-2">
                        <span className="segmented sm" role="group" aria-label={`${row.id} ${t('keepOrDrop')}`}>
                          <button type="button" tabIndex={-1} aria-pressed={d === 'y'} disabled={!r.canWrite} onClick={() => set(row, 'ok', d === 'y' ? '' : 'y')}>{t('keep')}</button>
                          <button type="button" tabIndex={-1} aria-pressed={d === 'n'} disabled={!r.canWrite} onClick={() => set(row, 'ok', d === 'n' ? '' : 'n')}>{t('drop')}</button>
                        </span>
                        {!d && <span className="text-muted" aria-hidden>—</span>}
                        {edited && <><span className="rm-dot" aria-hidden /><span className="sr-only">{t('inboxEdited')}</span></>}
                        <button type="button" tabIndex={-1} className="btn btn-ghost btn-sm btn-icon" aria-expanded={open} aria-label={t('inboxEdit', { id: row.id })} onClick={(e) => { e.stopPropagation(); setActive(i); setEditing(open ? null : k); }}>
                          {open ? <ChevronDown size={14} aria-hidden /> : <ChevronRight size={14} aria-hidden />}
                        </button>
                      </span>
                      {open && <RowEditor row={row} edits={edits} set={set} disabled={!r.canWrite} onClose={() => { setEditing(null); gridRef.current?.focus(); }} t={t} />}
                    </div>
                  );
                })}
              </div>
            )}

      <ManualRecordDialog open={adding} onClose={() => setAdding(false)} onAdded={load} />
      <UploadInboxDialog open={uploading} onClose={() => setUploading(false)} onLoaded={load} />
      <Dialog open={confirm === 'apply'} onClose={() => setConfirm(null)} title={t('applyConfirmTitle')} titleId="rm-apply-title" initialFocus="[data-cancel]" width={480}>
        <p className="text-meta text-ink-2">{t('applyIrreversible')}</p>
        <table className="data">
          <tbody>
            <tr><th scope="row">{t('applyKept')}</th><td className="num">{summary.keep}</td><td>{t('applyKeptNote', { events: summary.keepEvents, figures: summary.keepFigures })}</td></tr>
            <tr><th scope="row">{t('applyFixed')}</th><td className="num">{summary.fixed}</td><td>{t('applyFixedNote')}</td></tr>
            <tr><th scope="row">{t('applyDropped')}</th><td className="num">{summary.drop}</td><td>{t('applyDroppedNote')}</td></tr>
            <tr><th scope="row">{t('applyUndecided')}</th><td className="num">{summary.undecided}</td><td>{t('applyUndecidedNote')}</td></tr>
          </tbody>
        </table>
        <p className="text-label text-muted">{t('signingAs', { who: r.reviewer })}</p>
        <div className="flex flex-wrap items-center gap-2">
          <Button data-cancel onClick={() => setConfirm(null)}>{t('cancel')}</Button>
          <Button variant="primary" className="ms-auto" disabled={!!applyReason} onClick={() => { setConfirm(null); run('apply-review'); }}>{t('applyConfirm', { k: summary.keep, d: summary.drop })}</Button>
        </div>
      </Dialog>
      <Dialog open={confirm === 'discard'} onClose={() => setConfirm(null)} title={t('inboxDiscardConfirm', { n: dirty })} titleId="rm-discard-title" initialFocus="[data-cancel]">
        <div className="flex flex-wrap items-center gap-2">
          <Button data-cancel onClick={() => setConfirm(null)}>{t('cancel')}</Button>
          <Button className="rm-btn-danger ms-auto" onClick={() => { setEdits({}); setConfirm(null); r.announce(t('inboxDiscarded')); }}>{t('inboxDiscard')}</Button>
        </div>
      </Dialog>
    </div>
  );
}

function RowEditor({ row, edits, set, disabled, onClose, t }) {
  const first = useRef(null);
  useEffect(() => { first.current?.focus(); }, []);
  const v = (c) => valueOf(row, c, edits);
  const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); } };
  const sel = (col, list, labelOf) => (
    <label>{t(FIX_LABEL[col])}
      <select className="select" value={v(`fix_${col}`)} disabled={disabled} onChange={(e) => set(row, `fix_${col}`, e.target.value)}>
        <option value="">{t('fixNoChange')}</option>{list.map((x) => <option key={x} value={x}>{labelOf(x)}</option>)}
      </select>
    </label>
  );
  return (
    <div className="rm-editor" role="group" aria-label={t('inboxEdit', { id: row.id })} onKeyDown={onKey} onClick={(e) => e.stopPropagation()}>
      <label className="flex-1 min-w-[200px]">{t('inboxNote')}<input ref={first} className="input" value={v('note')} disabled={disabled} onChange={(e) => set(row, 'note', e.target.value)} /></label>
      {row.kind === 'event' && (
        <>
          {sel('actor', ACTORS, (x) => x)}
          {sel('signal', SIGNALS, (x) => t(`s_${x}`))}
          {sel('relevance', RELEVANCE, (x) => t(`rel_${x}`))}
          <label>{t('fixRespondsTo')}<input className="input" value={v('fix_responds_to')} disabled={disabled} placeholder="EVT-…" onChange={(e) => set(row, 'fix_responds_to', e.target.value)} /></label>
        </>
      )}
      <Button size="sm" variant="ghost" onClick={onClose}>{t('done')}</Button>
    </div>
  );
}
