import { CornerDownRight, Target, User } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { Alert, DraftTag, Ids, LinkedText, PriorityChip, SignalTag, VerdictBadge } from './ui.jsx';
import { ReviewActions } from '../review/slots.jsx';
import { Actor } from './PlatformLogo.jsx';

/**
 * §5.5 action card: player, posture, action, priority, owner role, horizon, goal; revisit trigger in Detail.
 * `highlight` flashes a card reached by a link; `children` adds page-specific controls at the foot.
 */
export function ActionCard({ r, issues = [], compact = false, id, highlight = false, children }) {
  const { t, pick, detail, actor } = useI18n();
  return (
    <article className={`action-card ${compact ? 'compact' : ''} ${highlight ? 'highlight' : ''}`} id={id} data-verdict={r.verdict ?? 'none'}>
      <div className="action-meta">
        <span className="tag strong">{r.player === 'all' ? t('allPlayers') : <Actor name={r.player} />}</span>
        {r.verdict && <VerdictBadge verdict={r.verdict} size="sm" />}
        <PriorityChip value={r.priority} />
        <DraftTag status={r.status} />
        {r.status === 'rejected' && <span className="tag rejected">{t('rejectedShort')}{r.rejected_reason ? `: ${r.rejected_reason}` : ''}</span>}
        {detail && <span className="tag mono">{r.rec_id}</span>}
      </div>
      <p className="action-text">{pick(r, 'action')}</p>
      {!compact && <p className="action-why"><LinkedText text={pick(r, 'rationale')} /></p>}
      <dl className="action-facts">
        <div><dt><Target size={12} aria-hidden /> {t('goal')}</dt><dd><LinkedText text={pick(r, 'goal')} /></dd></div>
        <div><dt><User size={12} aria-hidden /> {t('owner')}</dt><dd>{pick(r, 'owner_role')}{compact ? ` · ${t(r.horizon)}` : ''}</dd></div>
        {detail && (
          <div><dt>{t('lever')}</dt><dd>{t(`lever_${r.lever}`)} · {t('impact')} {t(`r_${r.impact}`)} · {t('feasibility')} {t(`r_${r.feasibility}`)} · {t('revisit')}: <span className="mono">{r.revisit_trigger}</span></dd></div>
        )}
      </dl>
      <Ids ids={r.evidence_ids} />
      {issues.map((code) => <Alert key={code}>{t(`issue_${code}`)}</Alert>)}
      {children}
      <ReviewActions id={`rec:${r.rec_id}`} record={r} />
    </article>
  );
}

/** One verified move: date, actor → target, summary, signal and relevance; the responses it drew. */
export function MoveRow({ e, responses = [], children, as: Tag = 'li' }) {
  const { t, pick, detail, actor } = useI18n();
  return (
    <Tag className="move-row">
      <span className="move-date tnum">{e.event_date}</span>
      <div className="move-body">
        <div className="move-title">
          <span className="move-actor"><Actor name={e.actor} /></span>
          {e.target && e.target !== 'market' && <span className="muted"> → <Actor name={e.target} /></span>}
          {detail && <span className="tag mono">{e.event_id}</span>}
        </div>
        <p className="move-summary">{pick(e, 'summary')}</p>
        <div className="action-meta">
          <SignalTag value={e.signal} />
          <span className="tag">{t(`at_${e.action_type}`)}</span>
          <span className={`tag rel-${e.relevance}`}>{t(`rel_${e.relevance}`)}</span>
        </div>
        {(responses.length > 0 || e.responds_to) && (
          <div className="move-links">
            {e.responds_to && detail && <span className="muted"><CornerDownRight size={12} aria-hidden /> {t('answers', { id: e.responds_to })}</span>}
            {responses.map((r) => (
              <span key={r.event_id} className="resp-link">
                <CornerDownRight size={12} aria-hidden /> {t('respondedIn', { who: actor(r.actor), n: r.lag_days })}
              </span>
            ))}
          </div>
        )}
        {children}
      </div>
    </Tag>
  );
}
