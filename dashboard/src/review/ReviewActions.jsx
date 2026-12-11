import { useState } from 'react';
import { Check, MessageSquareWarning, X } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { FULL_REVIEW, approvedLabel } from '../lib/approval.js';
import { useReview } from './context.js';

/** The sign-off state of a record. */
function stateOf(record) {
  const by = record.approved_by ?? null;
  return {
    status: record.status ?? 'draft',
    approvals: record.approvals ?? (by ? by.split(/,\s*/) : []),
    reason: record.rejected_reason,
    rejectedBy: record.rejected_by,
    request: record.change_request,
  };
}

/** Approve, Reject (reason required) and Request changes (note required) for one item, with who has approved so far. */
export function ReviewActions({ id, record, label }) {
  const { t } = useI18n();
  const r = useReview();
  const [form, setForm] = useState(null); // 'reject' | 'request_changes' while the note is being written
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!r.available) return null;

  const s = stateOf(record);
  const mine = s.approvals.includes(r.reviewer);
  const send = async (action, text) => {
    setBusy(true); setError('');
    try { await r.decide(id, action, text); setForm(null); setNote(''); } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const submit = (e) => { e.preventDefault(); if (note.trim()) send(form, note.trim()); };

  return (
    <div className={`review-box status-${s.status}`} onClick={(e) => e.stopPropagation()}>
      <div className="review-state">
        {label && <strong>{label}</strong>}
        {s.status === 'approved' && <span className="tag"><Check size={11} aria-hidden /> {approvedLabel(t, s.approvals)}</span>}
        {s.status === 'draft' && <span className="tag tag-draft">{t('approvalsSoFar', { n: s.approvals.length, need: r.required })}{s.approvals.length ? `: ${s.approvals.join(', ')}` : ''}</span>}
        {s.status === 'rejected' && <span className="tag"><X size={11} aria-hidden /> {t('rejectedBy', { who: s.rejectedBy ?? '—', why: s.reason ?? '' })}</span>}
        {s.request && s.status === 'draft' && <span className="text-label text-muted">{t('changesRequested', { who: s.request.by, note: s.request.note })}</span>}
      </div>
      {s.status !== 'approved' && (
        <div className="review-buttons">
          <button type="button" className="btn btn-sm btn-secondary" disabled={busy || !r.ready || mine || s.status === 'rejected'} onClick={() => send('approve')}
            title={!r.ready ? t('reviewNeedsLogin') : mine ? t('alreadyApprovedByYou') : undefined}><Check size={13} aria-hidden /> {t('approve')}</button>
          <button type="button" className="btn btn-sm btn-secondary" disabled={busy || !r.ready || s.status === 'rejected'} onClick={() => setForm('reject')}><X size={13} aria-hidden /> {t('reject')}</button>
          <button type="button" className="btn btn-sm btn-secondary" disabled={busy || !r.ready} onClick={() => setForm('request_changes')}><MessageSquareWarning size={13} aria-hidden /> {t('requestChanges')}</button>
        </div>
      )}
      {s.status === 'approved' && (
        <div className="review-buttons">
          {s.approvals.length < FULL_REVIEW && ( // the second review of an item one member approved
            <button type="button" className="btn btn-sm btn-secondary" disabled={busy || !r.ready || mine} onClick={() => send('approve')}
              title={!r.ready ? t('reviewNeedsLogin') : mine ? t('alreadyApprovedByYou') : undefined}><Check size={13} aria-hidden /> {t('approve')}</button>
          )}
          <button type="button" className="btn btn-sm btn-secondary" disabled={busy || !r.ready} onClick={() => setForm('request_changes')}><MessageSquareWarning size={13} aria-hidden /> {t('requestChanges')}</button>
        </div>
      )}
      {!r.ready && <p className="text-label text-muted">{t('reviewNeedsLogin')}</p>}
      {form && (
        <form className="review-form" onSubmit={submit}>
          <label className="text-label">{form === 'reject' ? t('rejectReason') : t('changeNote')}
            <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} required autoFocus />
          </label>
          <div className="review-buttons">
            <button type="submit" className="btn btn-sm btn-secondary" disabled={busy || !note.trim()}>{form === 'reject' ? t('reject') : t('requestChanges')}</button>
            <button type="button" className="btn btn-sm btn-secondary" onClick={() => { setForm(null); setNote(''); }}>{t('cancel')}</button>
          </div>
        </form>
      )}
      {error && <p className="review-error" role="alert">{error}</p>}
    </div>
  );
}

/** A titled list of ReviewActions, for charts that have no card of their own (V1, V2). */
export function ReviewList({ title, items }) {
  const { t } = useI18n();
  const r = useReview();
  if (!r.available || !items.length) return null;
  return (
    <section className="review-list" aria-label={title ?? t('reviewMode')}>
      <h4 className="subhead">{title ?? t('reviewMode')}</h4>
      {items.map((i) => <ReviewActions key={i.id} id={i.id} record={i.record} label={i.label} />)}
    </section>
  );
}
