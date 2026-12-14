import { useI18n } from '../lib/i18n.jsx';

/**
 * The one header every room page uses: a small eyebrow that says what kind of page it is (weekly flow, review gate,
 * agent, record), the page title as the room's h1, a one-line lead, then optional notes and actions.
 */
export default function PageHead({ eyebrow, icon, title, lead, actions, children }) {
  const { t } = useI18n();
  return (
    <header className="rm-phead">
      {icon && <span className="rm-phead-icon" aria-hidden>{icon}</span>}
      <div className="rm-phead-text">
        {eyebrow && <p className="rm-eyebrow">{eyebrow}</p>}
        <h1 id="rm-page-h1"><span className="sr-only">{t('roomTitle')}: </span>{title}</h1>
        {lead && <p className="rm-lead">{lead}</p>}
        {children}
      </div>
      {actions && <div className="rm-phead-actions">{actions}</div>}
    </header>
  );
}
