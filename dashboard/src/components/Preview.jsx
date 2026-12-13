import { useState } from 'react';
import { autoUpdate, flip, offset, safePolygon, shift, useDismiss, useFloating, useHover, useInteractions, useRole } from '@floating-ui/react';
import { useI18n } from '../lib/i18n.jsx';
import { useDash } from '../lib/dash.js';
import { monitoringFor, outletBoard, verdictBoard } from '../lib/model.js';
import { DraftTag, MonitorTag, SignalLabel, VerdictBadge, figureValue } from './ui.jsx';
import { PlatformName } from './PlatformLogo.jsx';

/**
 * A hover preview for a reference that carries more than its label (UX spec 4.4): an evidence ID or an actor label.
 * Pointer: hovering 400 ms shows it, and it can be entered. Keyboard: i or Shift+Space on the focused control; Esc closes it.
 * Hidden on touch. Rendered next to the control (not in a portal) so it also shows inside the modal drawer.
 * Returns the props to spread on the control and the card to render beside it.
 */
export function usePreview(body, label) {
  const { t } = useI18n();
  const [shown, setShown] = useState(false);
  const { refs, floatingStyles, context } = useFloating({
    open: shown, onOpenChange: setShown, placement: 'bottom-start', strategy: 'fixed', whileElementsMounted: autoUpdate,
    middleware: [offset(6), flip(), shift({ padding: 8 })],
  });
  const hover = useHover(context, { mouseOnly: true, delay: { open: 400, close: 80 }, handleClose: safePolygon() });
  const dismiss = useDismiss(context);
  const role = useRole(context, { role: 'tooltip' });
  const { getReferenceProps, getFloatingProps } = useInteractions([hover, dismiss, role]);

  const onKeyDown = (e) => {
    if (e.key === 'i' || (e.key === ' ' && e.shiftKey)) { e.preventDefault(); setShown((v) => !v); }
    // Esc closes the preview first; the drawer around it stays open.
    else if (e.key === 'Escape' && shown) { e.preventDefault(); e.stopPropagation(); setShown(false); }
  };
  const props = (own = {}) => ({ ref: refs.setReference, 'aria-keyshortcuts': 'i', ...getReferenceProps({ ...own, onKeyDown }) });
  const card = shown && (
    <span ref={refs.setFloating} style={floatingStyles} className="preview-card" aria-label={label} {...getFloatingProps()}>
      {body}
      <span className="text-label text-muted">{t('previewHint')}</span>
    </span>
  );
  return { props, card };
}

/** What an evidence record is: an event (date, signal, actors, summary) or a figure (subject, metric, period, value). */
export function EvidencePreview({ id }) {
  const { t, pick, actor } = useI18n();
  const { data } = useDash();
  if (id.startsWith('EV-')) {
    const e = data.events?.find((x) => x.event_id === id);
    if (!e) return <span className="text-meta text-muted">{id}</span>;
    return (
      <>
        <span className="flex flex-wrap items-center gap-x-2 text-label text-muted"><span className="tnum">{e.event_date}</span><SignalLabel value={e.signal} /></span>
        <span className="font-semibold text-meta">{actor(e.actor)}{e.target && e.target !== 'market' ? ` → ${actor(e.target)}` : ''}</span>
        <span className="text-meta text-ink-2 line-clamp-4">{pick(e, 'summary')}</span>
      </>
    );
  }
  const f = data.figures?.find((x) => x.figure_id === id);
  if (!f) return <span className="text-meta text-muted">{id}</span>;
  const metric = t(`fig_${f.metric}`) === `fig_${f.metric}` ? f.metric.replace(/_/g, ' ') : t(`fig_${f.metric}`);
  return (
    <>
      <span className="text-label text-muted">{actor(f.subject)} · {f.period}</span>
      <span className="text-meta text-ink-2">{metric}{f.detail ? ` · ${f.detail}` : ''}</span>
      <span className="font-semibold text-meta tnum">{figureValue(f)}</span>
    </>
  );
}

/** What an actor is rated, as people last set it: the verdict for a platform, the monitoring priority for a rival. */
export function ActorPreview({ name }) {
  const { t, actor } = useI18n();
  const { data } = useDash();
  const p = verdictBoard(data.verdicts ?? []).find((b) => b.platform === name);
  const o = outletBoard(data.outlets ?? []).find((b) => b.outlet === name && !b.self);
  const rec = p?.current ?? o?.current;
  return (
    <>
      <span className="font-semibold text-meta"><PlatformName name={name} label={actor(name)} /></span>
      {p && <span className="flex flex-wrap items-center gap-2"><VerdictBadge verdict={p.current.verdict} /><DraftTag status={p.current.status} /></span>}
      {o && <span className="flex flex-wrap items-center gap-2"><MonitorTag value={monitoringFor(o.current.market_commonality, o.current.resource_similarity)} /><DraftTag status={o.current.status} /></span>}
      {p && (
        <span className="flex flex-col gap-0.5 text-label text-ink-2">
          <span>{t('cooperation_value')}: {t(`r_${p.current.cooperation_value}`)}</span>
          <span>{t('competition_pressure')}: {t(`r_${p.current.competition_pressure}`)}</span>
        </span>
      )}
      {rec ? <span className="text-label text-muted">{t('ratedByPeople', { date: rec.rated_date })} · {t('notSetByTool')}{rec.evidence_ids?.length ? ` · ${t('evidenceRecordsN', { n: rec.evidence_ids.length })}` : ''}</span> : <span className="text-label text-muted">{t('noRatingsFor')}</span>}
    </>
  );
}
