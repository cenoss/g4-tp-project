import { Check, CheckCheck, CircleCheck, CircleCheckBig, CornerDownRight, User } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { cx } from '../lib/cx.js';
import { useTracking } from '../lib/tracking.jsx';
import { Alert, Card, DraftTag, Ids, LinkedText, RejectedTag, SignalLabel, Tag, ToggleButton, VerdictBadge } from './ui.jsx';
import { ObjectLink } from './ObjectLink.jsx';
import { Actor } from './PlatformLogo.jsx';

/**
 * §5.5 action card: player, posture, action, owner role, horizon; impact and feasibility in Detail.
 * The action sentence is the link that opens the card in the drawer (`linked={false}` inside that panel). The card itself
 * is never a click target. `highlight` marks a card reached by a link; `children` adds page-specific controls at the foot.
 * `urgency` shows the colour-coded priority of its horizon (Radio Satellite): Now urgent, Next prioritize, Later continuous.
 */
export function ActionCard({ r, issues = [], compact = false, id, highlight = false, linked = true, urgency = false, children }) {
  const { t, pick, detail } = useI18n();
  const tracking = useTracking();
  const fresh = tracking?.isNewCard(r);
  return (
    <Card as="article" variant="inset" accent={r.verdict ?? 'none'} className={cx('flex flex-col gap-2', compact && 'p-3', highlight && 'feed-flash')} id={id}>
      <div className="flex flex-wrap items-center gap-1.5">
        {urgency && <UrgencyTag horizon={r.horizon} />}
        <Tag variant="strong">{r.player === 'all' ? t('allPlayers') : <Actor name={r.player} />}</Tag>
        {r.verdict && <VerdictBadge verdict={r.verdict} size="sm" />}
        <DraftTag status={r.status} />
        {r.status === 'rejected' && <RejectedTag record={r} />}
        {fresh && <Tag variant="new">{t('newTag')}</Tag>}
        {detail && <Tag variant="id">{r.rec_id}</Tag>}
      </div>
      <p className="action-sentence">
        {linked ? <ObjectLink kind="card" id={r.rec_id}>{pick(r, 'action')}</ObjectLink> : pick(r, 'action')}
      </p>
      {!compact && <p className="text-meta text-ink-2"><LinkedText text={pick(r, 'rationale')} /></p>}
      <dl className="facts">
        <dt><User size={12} aria-hidden /> {t('owner')}</dt><dd>{pick(r, 'owner_role')}{compact ? ` · ${t(r.horizon)}` : ''}</dd>
        {detail && (
          <>
            <dt>{t('assessment')}</dt>
            <dd>{t('impact')} {t(`r_${r.impact}`)} · {t('feasibility')} {t(`r_${r.feasibility}`)}</dd>
          </>
        )}
      </dl>
      <Ids ids={r.evidence_ids} />
      {issues.map((code) => <Alert key={code}>{t(`issue_${code}`)}</Alert>)}
      {children}
    </Card>
  );
}

/** The colour-coded priority of a horizon: red Urgent (Now), yellow Prioritize (Next), green Continuous (Later). */
export function UrgencyTag({ horizon, short = false }) {
  const { t } = useI18n();
  if (!['now', 'next', 'later'].includes(horizon)) return null;
  return (
    <span className="urgency" data-level={horizon} title={`${t('urgLabel')}: ${t(`urg_${horizon}`)}`}>
      <span className="urgency-dot" aria-hidden />{short ? <span className="sr-only">{t(`urg_${horizon}`)}</span> : t(`urg_${horizon}`)}
    </span>
  );
}

/** The follow-up mark for an action card: quiet when On, kept in this browser only. */
export function FollowToggle({ recId }) {
  const { t } = useI18n();
  const tracking = useTracking();
  const done = !!tracking.followed[recId];
  return (
    <ToggleButton pressed={done} onClick={() => tracking.toggleFollowed(recId)}>
      {done ? <CircleCheckBig size={14} aria-hidden /> : <CircleCheck size={14} aria-hidden />} {done ? t('fuDone') : t('fuOpen')}
    </ToggleButton>
  );
}

/**
 * One verified move (FeedItem): date, actor → target, the summary as the link that opens the move, signal, type and
 * relevance, the responses it drew. `mark` adds the personal "read" mark. Two tab stops per row (the summary link and the
 * mark) plus the actor labels; there is no whole-row click target.
 */
export function FeedItem({ e, responses = [], cardCount = 0, mark, list, flash = false, children }) {
  const { t, pick, detail, actor } = useI18n();
  const reviewed = !!mark?.reviewed;
  const title = `${e.event_date}, ${actor(e.actor)}${e.target && e.target !== 'market' ? ` → ${actor(e.target)}` : ''}: ${pick(e, 'summary')}`;
  return (
    <li className="list-none">
      <article className={cx('feed-item', reviewed && 'is-read', flash && 'feed-flash')} data-move={e.event_id} aria-label={title}>
        <span className="feed-date">{e.event_date}</span>
        <div className="feed-main">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-body font-semibold">
            <Actor name={e.actor} plain />
            {e.target && e.target !== 'market' && <><span className="text-muted font-normal" aria-hidden>→</span><Actor name={e.target} plain /></>}
            {detail && <Tag variant="id">{e.event_id}</Tag>}
            {mark?.isNew && !reviewed && <Tag variant="new">{t('newTag')}</Tag>}
          </div>
          <p className="feed-summary"><ObjectLink kind="move" id={e.event_id} list={list}>{pick(e, 'summary')}</ObjectLink></p>
          <div className="feed-meta">
            <SignalLabel value={e.signal} />
            <Tag>{t(`at_${e.action_type}`)}</Tag>
            <Tag>{t(`rel_${e.relevance}`)}</Tag>
            {cardCount > 0 && <span className="text-meta text-muted">{t('actionCardsN', { n: cardCount })}</span>}
          </div>
          {(responses.length > 0 || (e.responds_to && detail)) && (
            <div className="flex flex-col gap-0.5 text-meta text-muted">
              {e.responds_to && detail && <span><CornerDownRight size={12} className="inline" aria-hidden /> {t('answers', { id: e.responds_to })}</span>}
              {responses.map((r) => (
                <span key={r.event_id}><CornerDownRight size={12} className="inline" aria-hidden /> {t('respondedIn', { who: actor(r.actor), n: r.lag_days })}</span>
              ))}
            </div>
          )}
          {children}
          {mark && (
            <div className="flex justify-end">
              <ToggleButton pressed={reviewed} onClick={mark.onToggle}>
                {reviewed ? <CheckCheck size={14} aria-hidden /> : <Check size={14} aria-hidden />} {reviewed ? t('reviewed') : t('markReviewed')}
              </ToggleButton>
            </div>
          )}
        </div>
      </article>
    </li>
  );
}
