import { useMemo } from 'react';
import { useDash } from '../../lib/dash.js';
import { isoWeekOf } from '../../lib/viz.js';
import { ACTORS, PLATFORMS, RIVALS, SIGNALS, responsesTo, suggestedResponse } from '../../lib/model.js';

export const WATCH_DAYS = 90;
export const NO_FILTERS = { signals: [], highOnly: false, response: 'all', hideReviewed: false, onlyNew: false, week: null };

/**
 * Harbor's filter state lives in the URL (#/harbor?actor=Meta&signal=competition,both&rel=high&resp=suggested&hide=read&new=1),
 * so a view can be linked and reproduced. Nothing is restored silently from storage. Invalid values are dropped and
 * reported through `ignored`.
 */
export function readFilters(query) {
  let ignored = false;
  const actor = query.get('actor');
  const player = actor && ACTORS.includes(actor) ? actor : null;
  if (actor && !player) ignored = true;
  const sig = (query.get('signal') ?? '').split(',').filter(Boolean);
  const signals = sig.filter((x) => SIGNALS.includes(x));
  if (signals.length !== sig.length) ignored = true;
  const rel = query.get('rel');
  if (rel && rel !== 'high') ignored = true;
  const resp = query.get('resp');
  const response = ['chosen', 'suggested'].includes(resp) ? resp : 'all';
  if (resp && response === 'all') ignored = true;
  const hide = query.get('hide');
  if (hide && hide !== 'read') ignored = true;
  const nw = query.get('new');
  if (nw && nw !== '1') ignored = true;
  const wk = query.get('wk');
  const week = wk && /^\d{4}-W\d{2}$/.test(wk) ? wk : null;
  if (wk && !week) ignored = true;
  return { player, filters: { signals, highOnly: rel === 'high', response, hideReviewed: hide === 'read', onlyNew: nw === '1', week }, ignored };
}

/** The query keys for a filter state (null removes a key). */
export const filtersToQuery = (player, f) => ({
  actor: player, signal: f.signals.length ? f.signals.join(',') : null, rel: f.highOnly ? 'high' : null,
  resp: f.response !== 'all' ? f.response : null, hide: f.hideReviewed ? 'read' : null, new: f.onlyNew ? '1' : null, wk: f.week ?? null,
});

/**
 * The Watch Tower's moves: the verified platform, rival, ETtoday, alliance and rule moves of the 90 days
 * up to the run date (failing that, the end of the latest weekly brief, or the newest event), oldest first.
 */
export function watchMoves(events, manifest, latestBrief) {
  const end = manifest?.run_date ?? latestBrief?.period_end ?? events.map((e) => e.event_date).sort().at(-1) ?? '';
  const start = end ? new Date(Date.parse(end) - WATCH_DAYS * 864e5).toISOString().slice(0, 10) : '';
  const moves = events
    .filter((e) => e.checked_by && e.event_date >= start && e.event_date <= end
      && (e.actor === 'ETtoday' || PLATFORMS.includes(e.actor) || RIVALS.includes(e.actor) || e.action_type === 'alliance_partnership' || e.action_type === 'rules_policy'))
    .sort((a, b) => a.event_date.localeCompare(b.event_date) || a.event_id.localeCompare(b.event_id));
  return { start, end, moves };
}

/**
 * Those moves and what hangs off them, computed once for the list and the drawer:
 * the answers each drew, the response chosen in a weekly brief, and the action cards citing each move.
 */
export function useWatchData(latestBrief) {
  const { data, manifest } = useDash();
  return useMemo(() => {
    const events = data.events ?? [];
    const chosen = new Map((data.watch_briefs ?? []).flatMap((b) => b.moves.map((m) => [m.event_id, { response: m.response, week: b.week }])));
    const cardsFor = new Map();
    for (const r of data.recommendations ?? []) for (const id of r.evidence_ids) cardsFor.set(id, [...(cardsFor.get(id) ?? []), r]);
    return {
      ...watchMoves(events, manifest, latestBrief), chosen, cardsFor,
      eventById: new Map(events.map((e) => [e.event_id, e])),
      answered: responsesTo(events),
      /** chosen (a weekly brief picked a response), suggested (only the rules propose one), or other. */
      kindOf: (e) => (chosen.has(e.event_id) ? 'chosen' : e.actor !== 'ETtoday' && suggestedResponse(e, data.verdicts) ? 'suggested' : 'other'),
    };
  }, [data.events, data.watch_briefs, data.recommendations, data.verdicts, manifest?.run_date, latestBrief?.period_end]);
}

/** A move involves a platform when the platform made it or was its target. */
export const involves = (e, player) => !player || e.actor === player || e.target === player;

/** Newest first, narrowed by the focused platform and the Watch Tower filters. */
export function filterMoves(watch, { player, filters, reviewed, isNew = () => false }) {
  return [...watch.moves].reverse().filter((e) => involves(e, player)
    && (!filters.week || isoWeekOf(e.event_date) === filters.week)
    && (!filters.signals.length || filters.signals.includes(e.signal))
    && (!filters.highOnly || e.relevance === 'high')
    && (filters.response === 'all' || watch.kindOf(e) === filters.response)
    && (!filters.hideReviewed || !reviewed[e.event_id])
    && (!filters.onlyNew || isNew(e)));
}
