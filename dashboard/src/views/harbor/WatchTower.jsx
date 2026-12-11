import { Check, ClipboardList, PanelRightOpen, X } from 'lucide-react';
import { useI18n } from '../../lib/i18n.jsx';
import { useDash } from '../../lib/dash.js';
import { PLATFORMS, SIGNALS, likelyResponders, suggestedResponse } from '../../lib/model.js';
import { CardFoot, FileError, Rating, ResponseChip } from '../../components/ui.jsx';
import { MoveRow } from '../../components/cards.jsx';
import { NO_FILTERS, WATCH_DAYS, involves } from './watch.js';
import { Actor } from '../../components/PlatformLogo.jsx';

/**
 * Watch Tower (§5.5): recent platform, rival and alliance moves, each with its most likely response,
 * narrowed by the platform in focus and the filters. A move opens in the drawer; the reader's marks
 * (reviewed, new since the last visit) are kept in this browser only.
 */
export function WatchTower({ watch, shown, filters, setFilters, player, onClearPlayer, tracking, onOpen }) {
  const { t, actor } = useI18n();
  const { errors } = useDash();
  const fresh = shown.filter((e) => tracking.isNew(e) && !tracking.reviewed[e.event_id]);
  const unreviewed = shown.filter((e) => !tracking.reviewed[e.event_id]).map((e) => e.event_id);
  const filtered = JSON.stringify(filters) !== JSON.stringify(NO_FILTERS);
  const set = (patch) => setFilters((f) => ({ ...f, ...patch }));
  // Pill counts: the moves for the platform in focus, before the other filters narrow them.
  const pool = watch.moves.filter((e) => involves(e, player));
  const count = (fn) => pool.filter(fn).length;
  const toggleSignal = (s) => set({ signals: filters.signals.includes(s) ? filters.signals.filter((x) => x !== s) : [...filters.signals, s] });

  return (
    <div className="watch-wrap">
      {!errors.events && (
        <div className="watch-toolbar">
          <div className="watch-filters" role="group" aria-label={t('filterMoves')}>
            {SIGNALS.map((s) => (
              <button key={s} type="button" className={`filter-chip signal-tag ${s}`} aria-pressed={filters.signals.includes(s)} onClick={() => toggleSignal(s)}>
                <span className="dot" aria-hidden />{t(`s_${s}`)}<span className="pill-count">{count((e) => e.signal === s)}</span>
              </button>
            ))}
            <button type="button" className="filter-chip" aria-pressed={filters.highOnly} onClick={() => set({ highOnly: !filters.highOnly })}>{t('highOnly')}<span className="pill-count">{count((e) => e.relevance === 'high')}</span></button>
            <div className="segmented" role="group" aria-label={t('responseFilter')}>
              {['all', 'chosen', 'suggested'].map((k) => (
                <button key={k} type="button" aria-pressed={filters.response === k} onClick={() => set({ response: k })}>{t(`rf_${k}`)}</button>
              ))}
            </div>
            <button type="button" className="filter-chip" aria-pressed={filters.hideReviewed} onClick={() => set({ hideReviewed: !filters.hideReviewed })}>{t('hideReviewed')}<span className="pill-count">{count((e) => tracking.reviewed[e.event_id])}</span></button>
          </div>
        </div>
      )}
    <section className="card panel watch-card" aria-labelledby="sec-watch">
      <header className="card-head">
        <div className="card-head-text">
          <span className="eyebrow">{t('eyebrowMoves')}</span>
          <h2 id="sec-watch" className="card-title-lg">{t('competitiveWatch')}</h2>
          <p className="q">{t('competitiveWatchSub')}</p>
        </div>
        <span className="tag tnum">{t('lastDays', { n: WATCH_DAYS })}</span>
      </header>

      {errors.events ? <FileError file="events.json" /> : (
        <>
          <div className="watch-status">
            <span aria-live="polite" className="tnum">{watch.moves.length ? t('movesShown', { n: shown.length, total: watch.moves.length }) : t('noData')}</span>
            {player && (
              <button type="button" className="focus-chip" onClick={onClearPlayer}>
                {t('showingFor', { who: actor(player) })} <X size={12} aria-hidden /><span className="sr-only">{t('clearFocus')}</span>
              </button>
            )}
            {filtered && <button type="button" className="link-btn" onClick={() => setFilters(NO_FILTERS)}>{t('resetFilters')}</button>}
            <span className="topbar-spacer" />
            {fresh.length > 0 && <span className="tag new-tag">{t('newCount', { n: fresh.length })}</span>}
            {unreviewed.length > 0 && (
              <button type="button" className="link-btn" onClick={() => tracking.markAllReviewed(unreviewed)}>{t('markAllReviewed')}</button>
            )}
          </div>

          <div className="watch-scroll">
            {shown.length === 0 ? <div className="state">{t(watch.moves.length ? 'noMovesMatch' : 'noData')}</div> : (
              <ul className="move-list watch-moves" tabIndex={0} aria-label={t('competitiveWatch')}>
                {shown.map((e) => (
                  <WatchMove
                    key={e.event_id} e={e} watch={watch} onOpen={onOpen}
                    reviewed={!!tracking.reviewed[e.event_id]} isNew={tracking.isNew(e)} onToggleReviewed={() => tracking.toggleReviewed(e.event_id)}
                  />
                ))}
              </ul>
            )}
          </div>

          <p className="tracking-note">
            {t('marksLocal')}
            {tracking.hasMarks && <button type="button" className="link-btn" onClick={tracking.clear}>{t('clearMarks')}</button>}
          </p>
        </>
      )}
      <CardFoot source="events.json · watch_briefs.json · verdicts.json · outlets.json · recommendations.json" asOf={watch.moves.at(-1)?.event_date} />
    </section>
    </div>
  );
}

function WatchMove({ e, watch, onOpen, reviewed, isNew, onToggleReviewed }) {
  const { t } = useI18n();
  const cards = watch.cardsFor.get(e.event_id) ?? [];
  return (
    <li className={`watch-move ${reviewed ? 'reviewed' : ''}`} data-move={e.event_id}>
      <MoveRow as="div" e={e} responses={watch.answered.get(e.event_id) ?? []}>
        <div className="move-actions">
          {isNew && !reviewed && <span className="tag new-tag">{t('newTag')}</span>}
          <button type="button" className="link-btn primary" onClick={() => onOpen(e.event_id)}>
            <PanelRightOpen size={13} aria-hidden /> {t('moveDetails')}
          </button>
          {cards.length > 0 && (
            <a className="link-btn" href={`#/harbor/rec-${cards[0].rec_id}`}>
              <ClipboardList size={13} aria-hidden /> {t('actionCardsN', { n: cards.length })}
            </a>
          )}
          <button type="button" className="link-btn" aria-pressed={reviewed} onClick={onToggleReviewed}>
            <Check size={13} aria-hidden /> {reviewed ? t('reviewed') : t('markReviewed')}
          </button>
        </div>
      </MoveRow>
      <MoveResponse e={e} chosen={watch.chosen.get(e.event_id)} />
    </li>
  );
}

/**
 * The most likely response to a move. For a platform or rival move, ETtoday's response as chosen in a weekly
 * brief or, failing that, suggested by the §5.3 rules; for ETtoday's own move, the rival most likely to answer.
 */
export function MoveResponse({ e, chosen, explain = false }) {
  const { t, detail } = useI18n();
  const { data } = useDash();
  const own = e.actor === 'ETtoday';
  const suggested = !chosen && !own ? suggestedResponse(e, data.verdicts) : null;
  const responders = own ? likelyResponders(data.outlets, e.event_date) : [];

  return (
    <div className="likely-response">
      <span className="subhead">{own ? t('likelyResponder') : t('likelyResponse')}</span>
      {own ? (
        responders.length ? responders.map((r) => (
          <div key={r.outlet} className="responder"><strong><Actor name={r.outlet} /></strong><Rating value={r.likelihood} /></div>
        )) : <span className="muted small">{t('r_insufficient_evidence')}</span>
      ) : chosen ? (
        <>
          <ResponseChip value={chosen.response} />
          <span className="muted small">{t(`respm_${chosen.response}`)}</span>
          <span className="muted small">{t('responseChosen', { week: chosen.week })}</span>
        </>
      ) : suggested ? (
        <>
          <ResponseChip value={suggested} suggested />
          <span className="muted small">{t(`respm_${suggested}`)}</span>
          <span className="muted small">{t('responseSuggested')}{detail || explain ? ` · ${t('suggestionBasis')}` : ''}</span>
        </>
      ) : (
        <span className="muted small">{e.action_type === 'rules_policy' ? t('rulesResponse') : t(PLATFORMS.includes(e.actor) ? 'noSuggestionVerdict' : 'noSuggestion')}</span>
      )}
    </div>
  );
}
