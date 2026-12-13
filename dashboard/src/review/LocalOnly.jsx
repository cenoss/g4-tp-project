import { Copy, Lock, RotateCw } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { useToast } from '../components/Toast.jsx';
import { Button, State } from '../components/ui.jsx';
import { useReview } from './context.js';

export const START_COMMAND = 'npm run review-mode';

/** "Available on the local review server" (published site, or the server is not answering). Never a fake 0. */
export default function LocalOnly({ what = 'runs' }) {
  const { t } = useI18n();
  const r = useReview();
  const toast = useToast();
  if (r.mode === 'local' && r.conn === 'probing') return <div className="rm-section-pad"><State kind="loading">{t('connChecking')}</State></div>;
  const copy = () => navigator.clipboard?.writeText(START_COMMAND).then(() => toast.show(t('copied'), { ms: 3000 }), () => {});
  return (
    <div className="rm-section-pad">
      <div className="state empty">
        <Lock size={18} className="text-muted" aria-hidden />
        <p>{t(what === 'runs' ? 'jobsLocalOnly' : 'inboxLocalOnly')}</p>
        <p className="flex flex-wrap items-center justify-center gap-2">
          <code className="tag tag-id">{START_COMMAND}</code>
          <Button size="sm" variant="ghost" onClick={copy}><Copy size={14} aria-hidden />{t('copy')}</Button>
          {r.mode === 'local' && <Button size="sm" onClick={() => r.retry?.()}><RotateCw size={14} aria-hidden />{t('connRetry')}</Button>}
        </p>
      </div>
    </div>
  );
}
