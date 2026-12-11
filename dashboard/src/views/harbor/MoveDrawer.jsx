import { useEffect, useRef } from 'react';
import { Check, ChevronLeft, ChevronRight, CornerDownRight, ExternalLink, X } from 'lucide-react';
import { useI18n } from '../../lib/i18n.jsx';
import { useDash } from '../../lib/dash.js';
import { breaksResponseRule } from '../../lib/model.js';
import { Alert, SignalTag, Unverified } from '../../components/ui.jsx';
import { ActionCard } from '../../components/cards.jsx';
import { MoveResponse } from './WatchTower.jsx';
import { Actor } from '../../components/PlatformLogo.jsx';

/**
 * One move in full, in a native modal <dialog> (focus trap, Esc and backdrop come from the browser):
 * source, the response, the moves it answers and that answered it, and the action cards built on it.
 * Previous / Next step through the Watch Tower's current list when the move is in it.
 */
export function MoveDrawer({ e, watch, shown, onOpen, onClose, tracking }) {
  const { t, pick, actor, detail } = useI18n();
  const { data } = useDash();
  const ref = useRef(null);

  useEffect(() => {
    const dlg = ref.current;
    if (e && !dlg.open) dlg.showModal();
    if (!e && dlg.open) dlg.close();
  }, [e]);

  const i = e ? shown.findIndex((m) => m.event_id === e.event_id) : -1;
  const prev = i > 0 ? shown[i - 1] : null;
  const next = i >= 0 && i < shown.length - 1 ? shown[i + 1] : null;
  const chosen = e && watch.chosen.get(e.event_id);
  const answers = e?.responds_to ? watch.eventById.get(e.responds_to) : null;
  const answeredBy = e ? watch.answered.get(e.event_id) ?? [] : [];
  const cards = e ? watch.cardsFor.get(e.event_id) ?? [] : [];
  const reviewed = e && !!tracking.reviewed[e.event_id];

  const moveLink = (m, lag) => (
    <button key={m.event_id} type="button" className="link-btn" onClick={() => onOpen(m.event_id, true)}>
      <CornerDownRight size={12} aria-hidden /> <span className="tnum">{m.event_date}</span> <Actor name={m.actor} />: {pick(m, 'summary')}
      {lag != null && <span className="muted"> · {t('dayShort', { n: lag })}</span>}
    </button>
  );

  return (
    <dialog
      ref={ref} className="drawer" aria-labelledby="drawer-title"
      onClose={onClose} onClick={(ev) => { if (ev.target === ref.current) ref.current.close(); }}
    >
      {e && (
        <div className="drawer-body">
          <header className="drawer-head">
            <span className="tnum muted">{e.event_date}</span>
            <span className="topbar-spacer" />
            <button type="button" className="icon-btn" disabled={!prev} onClick={() => onOpen(prev.event_id, true)} aria-label={t('prevMove')}><ChevronLeft size={15} aria-hidden /></button>
            <button type="button" className="icon-btn" disabled={!next} onClick={() => onOpen(next.event_id, true)} aria-label={t('nextMove')}><ChevronRight size={15} aria-hidden /></button>
            <button type="button" className="icon-btn" onClick={() => ref.current.close()} aria-label={t('closeDrawer')}><X size={15} aria-hidden /></button>
          </header>

          <h2 id="drawer-title" className="drawer-title">
            {actor(e.actor)}{e.target && e.target !== 'market' && <span className="muted"> → {actor(e.target)}</span>}
          </h2>
          <p className="drawer-summary">{pick(e, 'summary')}</p>
          <div className="action-meta">
            <SignalTag value={e.signal} />
            <span className="tag">{t(`at_${e.action_type}`)}</span>
            <span className={`tag rel-${e.relevance}`}>{t(`rel_${e.relevance}`)}</span>
            {detail && <span className="tag mono">{e.event_id}</span>}
          </div>
          <button type="button" className="link-btn" aria-pressed={reviewed} onClick={() => tracking.toggleReviewed(e.event_id)}>
            <Check size={13} aria-hidden /> {reviewed ? t('reviewed') : t('markReviewed')}
          </button>

          <section className="drawer-sec">
            <h3 className="subhead">{t('sourceLabel')}</h3>
            <p className="small">
              {e.source_url ? <a href={e.source_url} target="_blank" rel="noreferrer">{e.source_name} <ExternalLink size={11} aria-hidden /></a> : e.source_name}
              {e.source_tier && <span className="muted"> · {t('tierN', { n: e.source_tier })}</span>}
            </p>
            {!e.checked_by && <p className="small"><Unverified /></p>}
            {detail && e.checked_by && <p className="small muted">{t('checkedByOn', { who: e.checked_by, date: e.checked_date ?? '—' })}</p>}
          </section>

          <section className="drawer-sec">
            <MoveResponse e={e} chosen={chosen} explain />
            {chosen && breaksResponseRule(e, chosen.response, data.verdicts) && <Alert>{t('ruleBreach')}</Alert>}
          </section>

          {(answers || answeredBy.length > 0) && (
            <section className="drawer-sec">
              <h3 className="subhead">{t('relatedMoves')}</h3>
              <div className="drawer-links">
                {answers && <><span className="small muted">{t('answersMove')}</span>{moveLink(answers)}</>}
                {answeredBy.length > 0 && <span className="small muted">{t('answeredBy')}</span>}
                {answeredBy.map((m) => moveLink(m, m.lag_days))}
              </div>
            </section>
          )}

          <section className="drawer-sec">
            <h3 className="subhead">{t('linkedCards')}</h3>
            {cards.length === 0 ? <p className="small muted">{t('noLinkedCards')}</p> : (
              <div className="stack">
                {cards.map((r) => (
                  <a key={r.rec_id} className="drawer-card-link" href={`#/harbor/rec-${r.rec_id}`}>
                    <ActionCard r={r} compact />
                  </a>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </dialog>
  );
}
