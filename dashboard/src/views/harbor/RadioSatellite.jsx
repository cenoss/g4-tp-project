import { useState } from 'react';
import { CircleCheckBig, CornerDownRight, RotateCcw } from 'lucide-react';
import { useI18n } from '../../lib/i18n.jsx';
import { useDash } from '../../lib/dash.js';
import { HORIZONS, cardIssues, reopenedByScenario, topActionsByHorizon } from '../../lib/model.js';
import { FileError } from '../../components/ui.jsx';
import { ActionCard } from '../../components/cards.jsx';
import { useReview } from '../../review/context.js';

/**
 * Radio Satellite: the top actions, one tab per horizon (arrow keys move between tabs), narrowed to the
 * platform in focus. A deep link to a card (#/harbor/rec-…) opens the tab that holds it, before the app
 * scrolls to it. Under a what-if scenario, cards whose verdict the scenario would overturn are tagged.
 */
export function RadioSatellite({ board, scenarioBoard, player, section, watch, tracking, onOpen }) {
  const { t, actor } = useI18n();
  const { data, errors } = useDash();
  const review = useReview();
  const recs = data.recommendations ?? [];
  const linked = recs.find((r) => section === `rec-${r.rec_id}`)?.horizon;
  const [tab, setTab] = useState(linked ?? HORIZONS[0]);
  const [seen, setSeen] = useState(section);
  if (section !== seen) {
    setSeen(section);
    if (linked) setTab(linked);
  }
  const drafts = recs.filter((r) => r.status !== 'approved').length;
  const top = topActionsByHorizon(recs);
  const byHorizon = Object.fromEntries(HORIZONS.map((h) => [h, top[h].filter((r) => !player || r.player === player || r.player === 'all')]));
  const wouldReopen = (r) => reopenedByScenario(r, board, scenarioBoard);
  const onKey = (ev) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[ev.key];
    if (!step) return;
    const next = HORIZONS[(HORIZONS.indexOf(tab) + step + HORIZONS.length) % HORIZONS.length];
    setTab(next);
    document.getElementById(`htab-${next}`)?.focus();
  };

  return (
    <section className="section" aria-labelledby="sec-actions">
      <div className="section-head">
        <h2 id="sec-actions">{t('topActions')}</h2>
        <p>{t('topActionsSub')}</p>
        {player && <span className="tag">{t('showingFor', { who: actor(player) })}</span>}
        {drafts > 0 && <span className="tag draft">{t('draftsPending', { n: drafts })}</span>}
      </div>
      {errors.recommendations ? <FileError file="recommendations.json" /> : (
        <>
          <div className="horizon-tabs" role="tablist" aria-label={t('topActions')} onKeyDown={onKey}>
            {HORIZONS.map((h) => {
              const reopen = byHorizon[h].filter(wouldReopen).length;
              return (
                <button
                  key={h} id={`htab-${h}`} type="button" role="tab" aria-selected={tab === h} aria-controls={`hpanel-${h}`}
                  tabIndex={tab === h ? 0 : -1} onClick={() => setTab(h)}
                >
                  {t(h)} <span className="sub">{t(`${h}Sub`)}</span> <span className="count tnum">· {recs.length ? byHorizon[h].length : '—'}</span>
                  {reopen > 0 && <span className="reopen-count tnum" title={t('wouldReopen')}>{reopen}</span>}
                </button>
              );
            })}
          </div>
          <div className="horizon-col" id={`hpanel-${tab}`} role="tabpanel" aria-labelledby={`htab-${tab}`}>
            {byHorizon[tab].length === 0 && <p className="muted small">{!recs.length ? t('noData') : player ? t('noActionsFor', { who: actor(player) }) : t('noActions')}</p>}
            {byHorizon[tab].map((r) => {
              const moves = r.evidence_ids.map((id) => watch.eventById.get(id)).filter(Boolean);
              const followed = !!tracking.followed[r.rec_id];
              return (
                <ActionCard key={r.rec_id} r={r} id={`rec-${r.rec_id}`} issues={cardIssues(r, board)} highlight={section === `rec-${r.rec_id}`}>
                  <div className="card-controls">
                    {wouldReopen(r) && <span className="tag scenario-tag"><RotateCcw size={11} aria-hidden /> {t('wouldReopen')}</span>}
                    {moves.length > 0 && (
                      <span className="based-on">
                        <span className="muted">{t('basedOnN', { n: moves.length })}</span>
                        {moves.map((m) => (
                          <button key={m.event_id} type="button" className="link-btn" onClick={() => onOpen(m.event_id)}>
                            <CornerDownRight size={12} aria-hidden /> <span className="tnum">{m.event_date}</span> {actor(m.actor)}
                          </button>
                        ))}
                      </span>
                    )}
                    <span className="topbar-spacer" />
                    <button type="button" className="link-btn" aria-pressed={followed} onClick={() => tracking.toggleFollowed(r.rec_id)}>
                      <CircleCheckBig size={13} aria-hidden /> {followed ? t('followedUp') : t('markFollowed')}
                    </button>
                  </div>
                </ActionCard>
              );
            })}
          </div>
          {/* Review mode: the tabs hold approved cards only, so cards still waiting for sign-off are listed here. */}
          {review.available && recs.some((r) => r.status !== 'approved') && (
            <div className="review-queue">
              <h3 className="subhead">{t('awaitingApproval', { n: recs.filter((r) => r.status === 'draft').length })}</h3>
              {recs.filter((r) => r.status !== 'approved').map((r) => (
                <ActionCard key={r.rec_id} r={r} id={`rec-${r.rec_id}`} issues={cardIssues(r, board)} highlight={section === `rec-${r.rec_id}`} />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
