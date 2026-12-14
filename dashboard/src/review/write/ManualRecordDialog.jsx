import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useI18n } from '../../lib/i18n.jsx';
import { ACTION_TYPES, ACTORS, RELEVANCE, SIGNALS } from '../../lib/model.js';
import { errorKey } from '../../lib/reviewErrors.js';
import { Button } from '../../components/ui.jsx';
import { useReview } from '../context.js';
import Dialog from './Dialog.jsx';

const EMPTY = {
  event_date: '', actor: '', target: '', title: '', summary_en: '', summary_zh: '', source_name: '', source_url: '', source_tier: '',
  action_type: '', signal: '', relevance: '',
};

/** A reviewer adds one event by hand (PRD: manual records). The API checks it like manual_records.csv and stages it under
 *  the reviewer's name; with all tags it goes straight to the H2 list, otherwise the Evidence Analyst tags it next run. */
export default function ManualRecordDialog({ open, onClose, onAdded }) {
  const { t, actor } = useI18n();
  const r = useReview();
  const [rec, setRec] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (k) => (e) => setRec((x) => ({ ...x, [k]: e.target.value }));
  const close = () => { setError(null); onClose(); };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const out = await r.addManual(Object.fromEntries(Object.entries(rec).filter(([, v]) => v.trim())));
      r.announce(t(out.tagged ? 'manualAddedTagged' : 'manualAddedUntagged', { id: out.id }));
      setRec(EMPTY);
      onAdded?.();
      close();
    } catch (err) { setError({ code: err.code ?? 'server_error', message: err.message }); }
    finally { setBusy(false); }
  };

  const select = (k, list, labelOf, required = false) => (
    <select className="select w-full" value={rec[k]} onChange={set(k)} required={required}>
      <option value="">{required ? t('manualChoose') : t('manualNone')}</option>
      {list.map((x) => <option key={x} value={x}>{labelOf(x)}</option>)}
    </select>
  );
  const field = (label, control, hint) => (
    <label className="flex flex-col gap-1 text-label">{label}{control}{hint && <span className="text-muted">{hint}</span>}</label>
  );

  return (
    <Dialog open={open} onClose={close} title={t('manualTitle')} titleId="rm-manual-title" width={640}>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <p className="text-meta text-ink-2">{t('manualLead')}</p>
        <div className="grid gap-3 sm:grid-cols-3">
          {field(t('date'), <input type="date" className="input" required min="2025-01-01" max="2026-12-31" value={rec.event_date} onChange={set('event_date')} />)}
          {field(t('manualActor'), select('actor', ACTORS, (x) => actor(x) ?? x, true))}
          {field(t('manualTarget'), select('target', ACTORS, (x) => actor(x) ?? x))}
        </div>
        {field(t('manualTitleEn'), <input className="input" value={rec.summary_en} onChange={set('summary_en')} maxLength={300} />, t('manualSummaryHint'))}
        {field(t('manualTitleZh'), <input className="input" value={rec.summary_zh} onChange={set('summary_zh')} maxLength={200} />)}
        <div className="grid gap-3 sm:grid-cols-3">
          {field(t('manualSourceName'), <input className="input" required value={rec.source_name} onChange={set('source_name')} />)}
          <div className="sm:col-span-2">{field(t('manualSourceUrl'), <input type="url" className="input w-full" required placeholder="https://…" value={rec.source_url} onChange={set('source_url')} />)}</div>
        </div>
        {field(t('manualTier'), select('source_tier', ['1', '2', '3'], (x) => t(`manualTier${x}`), true))}
        <fieldset className="flex flex-col gap-2">
          <legend className="text-label text-ink-2">{t('manualTags')}</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            {field(t('manualType'), select('action_type', ACTION_TYPES, (x) => t(`at_${x}`)))}
            {field(t('manualSignal'), select('signal', SIGNALS, (x) => t(`s_${x}`)))}
            {field(t('manualRelevance'), select('relevance', RELEVANCE, (x) => t(`rel_${x}`)))}
          </div>
        </fieldset>
        {error && (
          <p className="rm-err" role="alert"><AlertTriangle size={14} aria-hidden />{error.code === 'bad_request' || error.code === 'duplicate' ? error.message : t(errorKey(error.code))}</p>
        )}
        <p className="text-label text-muted">{t('manualSubmittedAs', { who: r.reviewer })}</p>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" onClick={close}>{t('cancel')}</Button>
          <Button type="submit" variant="primary" className="ms-auto" busy={busy} disabled={!r.canWrite || !(rec.summary_en.trim() || rec.summary_zh.trim())}>{t('manualAdd')}</Button>
        </div>
      </form>
    </Dialog>
  );
}
