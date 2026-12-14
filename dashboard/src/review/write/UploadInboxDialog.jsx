import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useI18n } from '../../lib/i18n.jsx';
import { errorKey } from '../../lib/reviewErrors.js';
import { Button } from '../../components/ui.jsx';
import { useReview } from '../context.js';
import Dialog from './Dialog.jsx';

// The data_inbox folders and the files the loader reads in each (scripts/collect/inbox.mjs FOLDERS; the API checks the same list).
export const UPLOADS = {
  mops: ['figures.csv', 'events.csv'], ncc_survey: ['figures.csv'], reuters_dnr: ['figures.csv'], legislative_yuan: ['events.csv'],
  ncc_decisions: ['events.csv'], fair_trade_commission: ['events.csv'], company_registration: ['figures.csv'], manual: ['manual_records.csv'],
};
const MAX = 2_000_000;

/** Load inbox from the room: one CSV that would go in data_inbox/, staged by the same loader the Mac ran. */
export default function UploadInboxDialog({ open, onClose, onLoaded }) {
  const { t } = useI18n();
  const r = useReview();
  const [folder, setFolder] = useState('');
  const [name, setName] = useState('');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const close = () => { setError(null); setResult(null); setFile(null); onClose(); };
  const pickFolder = (f) => { setFolder(f); setName(UPLOADS[f]?.length === 1 ? UPLOADS[f][0] : ''); setResult(null); };

  const submit = async (e) => {
    e.preventDefault();
    if (!file) return;
    if (file.size > MAX) { setError({ code: 'bad_request', message: t('uploadTooBig') }); return; }
    setBusy(true); setError(null); setResult(null);
    try {
      const out = await r.uploadInbox({ folder, name, text: await file.text() });
      setResult(out);
      r.announce(t('uploadDone', { events: out.events, figures: out.figures }));
      onLoaded?.();
    } catch (err) { setError({ code: err.code ?? 'server_error', message: err.message }); }
    finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onClose={close} title={t('uploadTitle')} titleId="rm-upload-title" width={560}>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <p className="text-meta text-ink-2">{t('uploadLead')}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-label">{t('uploadFolder')}
            <select className="select w-full" required value={folder} onChange={(e) => pickFolder(e.target.value)}>
              <option value="">{t('manualChoose')}</option>
              {Object.keys(UPLOADS).map((f) => <option key={f} value={f}>{f === 'manual' ? t('uploadManualFolder') : f}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-label">{t('uploadFileKind')}
            <select className="select w-full" required value={name} onChange={(e) => setName(e.target.value)} disabled={!folder}>
              <option value="">{t('manualChoose')}</option>
              {(UPLOADS[folder] ?? []).map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
        </div>
        <label className="flex flex-col gap-1 text-label">{t('uploadFile')}
          <input type="file" accept=".csv,text/csv" required className="input" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setResult(null); }} />
        </label>
        {result && (
          <div className="text-meta" role="status">
            <p>{t('uploadResult', { events: result.events, figures: result.figures, skipped: result.skipped, rejected: result.rejected })}</p>
            {result.rejected_rows?.length > 0 && (
              <ul className="text-label text-ink-2 list-disc ps-5">{result.rejected_rows.map((x) => <li key={x.row}>{x.row}: {x.reason}</li>)}</ul>
            )}
          </div>
        )}
        {error && (
          <p className="rm-err" role="alert"><AlertTriangle size={14} aria-hidden />{error.code === 'bad_request' ? error.message : t(errorKey(error.code))}</p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" onClick={close}>{result ? t('close') : t('cancel')}</Button>
          <Button type="submit" variant="primary" className="ms-auto" busy={busy} disabled={!r.canWrite || !folder || !name || !file}>{t('uploadSubmit')}</Button>
        </div>
      </form>
    </Dialog>
  );
}
