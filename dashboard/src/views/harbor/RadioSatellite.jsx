import { useState } from 'react';
import { useI18n } from '../../lib/i18n.jsx';
import { useDash } from '../../lib/dash.js';
import { HORIZONS, cardIssues, topActionsByHorizon } from '../../lib/model.js';
import { Card, FileError, Header, State, Tag } from '../../components/ui.jsx';
import { ActionCard, FollowToggle } from '../../components/cards.jsx';
import { useReview } from '../../review/context.js';

/**
 * Radio Satellite: the top actions, one tab per horizon (arrow keys move between tabs), narrowed to the focused
 * platform. Each card's action sentence opens it in the drawer; the follow-up mark is the reader's own.
 */
export function RadioSatellite({ board, player }) {
  const { t, actor } = useI18n();
  const { data, errors } = useDash();
  const review = useReview();
  const recs = data.recommendations ?? [];
  const [tab, setTab] = useState(HORIZONS[0]);
  const drafts = recs.filter((r) => r.status === 'draft').length;
  const top = topActionsByHorizon(recs);
  const byHorizon = Object.fromEntries(HORIZONS.map((h) => [h, top[h].filter((r) => !player || r.player === player || r.player === 'all')]));
  const onKey = (ev) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[ev.key];
    if (ev.key === 'Home' || ev.key === 'End') {
      ev.preventDefault();
      const next = ev.key === 'Home' ? HORIZONS[0] : HORIZONS.at(-1);
      setTab(next); document.getElementById(`htab-${next}`)?.focus();
      return;
    }
    if (!step) return;
    ev.preventDefault();
    const next = HORIZONS[(HORIZONS.indexOf(tab) + step + HORIZONS.length) % HORIZONS.length];
    setTab(next);
    document.getElementById(`htab-${next}`)?.focus();
  };

  return (
    <Card as="section" id="actions" aria-labelledby="actions-title" className="flex flex-col gap-3">
      <Header
        level={2} id="actions-title" title={t('topActions')} sub={t('eyebrowActions')} desc={t('topActionsSub')} className="!mb-0"
        meta={<>{drafts > 0 && <Tag>{t('stillInReview', { n: drafts })}</Tag>}</>}
      />
      {errors.recommendations ? <FileError file="recommendations.json" /> : (
        <>
          <div className="tabs" role="tablist" aria-label={t('topActions')} onKeyDown={onKey}>
            {HORIZONS.map((h) => (
              <button
                key={h} id={`htab-${h}`} type="button" role="tab" className="tab" aria-selected={tab === h} aria-controls={`hpanel-${h}`}
                tabIndex={tab === h ? 0 : -1} onClick={() => setTab(h)}
              >
                {t(h)} <span className="tab-sub">{t(`${h}Sub`)}</span> <span className="tab-sub tnum">· {recs.length ? byHorizon[h].length : '—'}</span>
              </button>
            ))}
          </div>
          <div id={`hpanel-${tab}`} role="tabpanel" aria-labelledby={`htab-${tab}`} className="flex flex-col gap-3">
            {byHorizon[tab].length === 0 && <State kind="empty" size="sm">{!recs.length ? t('noData') : player ? t('noActionsFor', { who: actor(player) }) : t('noActions')}</State>}
            {byHorizon[tab].map((r) => (
              <ActionCard key={r.rec_id} r={r} id={`card-${r.rec_id}`} issues={cardIssues(r, board)} compact>
                <div className="flex justify-end"><FollowToggle recId={r.rec_id} /></div>
              </ActionCard>
            ))}
          </div>
          {/* Review mode: the tabs hold approved cards only, so cards still waiting for sign-off are listed here. */}
          {review.available && recs.some((r) => r.status !== 'approved') && (
            <div className="flex flex-col gap-3">
              <h3 className="subhead">{t('awaitingApproval', { n: recs.filter((r) => r.status === 'draft').length })}</h3>
              {recs.filter((r) => r.status !== 'approved').map((r) => <ActionCard key={r.rec_id} r={r} id={`card-${r.rec_id}`} issues={cardIssues(r, board)} compact />)}
            </div>
          )}
        </>
      )}
    </Card>
  );
}
