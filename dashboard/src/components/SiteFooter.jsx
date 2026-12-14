import { GraduationCap } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';

/** The course footer, on the main site and in the control room: the two professors, in the reader's language. */
export function SiteFooter({ room = false }) {
  const { t } = useI18n();
  return (
    <footer className={room ? 'site-footer site-footer-room' : 'site-footer'}>
      <GraduationCap size={15} aria-hidden />
      <span><span className="site-footer-label">{t('footerAdvisors')}</span> {t('footerProfs')}</span>
    </footer>
  );
}
