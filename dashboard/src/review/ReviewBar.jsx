import { ShieldCheck } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { useReview } from './context.js';

/** Toolbar control: who is reviewing and the team PIN. Shown only in review mode. */
export default function ReviewBar() {
  const { t } = useI18n();
  const r = useReview();
  if (!r.available) return null;
  return (
    <div className="review-bar" role="group" aria-label={t('reviewMode')}>
      <ShieldCheck size={15} aria-hidden />
      <strong>{t('reviewMode')}</strong>
      <select className="select" value={r.reviewer} onChange={(e) => r.setReviewer(e.target.value)} aria-label={t('reviewer')}>
        <option value="">{t('pickReviewer')}</option>
        {r.reviewers.map((n) => <option key={n} value={n}>{n}</option>)}
      </select>
      <input className="select" type="password" autoComplete="off" placeholder={t('pin')} aria-label={t('pin')} value={r.pin} onChange={(e) => r.setPin(e.target.value)} />
    </div>
  );
}
