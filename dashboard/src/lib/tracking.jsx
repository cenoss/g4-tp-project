import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { isNewMove, rollVisit } from './visits.js';

/**
 * Personal marks on Harbor and Port, kept in this browser only: moves the reader has read and action cards they have
 * followed up, and the day of their previous visit. Nothing here is shared with the team or written to the data files.
 * If storage is blocked the marks still work for the visit; they are just not kept.
 *
 * "Since your last visit": the visit day moves only when the calendar day changes, so reloading twice on the same day
 * keeps the New tags stable. `seenRecIds` holds the action-card ids this browser had seen before today; a card is New
 * when its id is not in it (cards have no date field, so nothing is estimated).
 */
const STORAGE_KEY = 'psd.tracking.v1';
const EMPTY = { reviewed: {}, followed: {}, lastDay: null, previousDay: null, seenRecIds: [], seenRecToday: [] };

const read = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return raw && typeof raw === 'object' ? { ...EMPTY, ...raw } : { ...EMPTY };
  } catch { return { ...EMPTY }; }
};
const write = (state) => {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* storage unavailable */ }
};
export const today = () => new Date().toISOString().slice(0, 10);


// Rolled once per page load, before any component reads it, so "new" stays stable while the page is open
// (and React's double mount in development does not erase it).
const INITIAL = rollVisit(read(), today());
write(INITIAL);

const TrackingContext = createContext(null);
export const useTracking = () => useContext(TrackingContext);

export function TrackingProvider({ children }) {
  const [state, setState] = useState(INITIAL);
  useEffect(() => { write(state); }, [state]);

  const toggle = useCallback((kind, id) => setState((s) => {
    const next = { ...s[kind] };
    if (next[id]) delete next[id]; else next[id] = today();
    return { ...s, [kind]: next };
  }), []);
  const markAll = useCallback((kind, ids) => setState((s) => ({
    ...s, [kind]: { ...s[kind], ...Object.fromEntries(ids.filter((id) => !s[kind][id]).map((id) => [id, today()])) },
  })), []);
  const recordSeen = useCallback((ids) => setState((s) => {
    const fresh = ids.filter((id) => !s.seenRecToday.includes(id));
    return fresh.length ? { ...s, seenRecToday: [...s.seenRecToday, ...fresh] } : s;
  }), []);

  const value = useMemo(() => ({
    reviewed: state.reviewed,
    followed: state.followed,
    previousDay: state.previousDay,
    seenRecIds: state.seenRecIds,
    isNew: (e) => isNewMove(state.previousDay, e),
    /** An action card is new when this browser had not seen its id before today. Only meaningful once there is a previous visit. */
    isNewCard: (r) => !!state.previousDay && !state.seenRecIds.includes(r.rec_id),
    hasVisited: !!state.previousDay,
    toggleReviewed: (id) => toggle('reviewed', id),
    toggleFollowed: (id) => toggle('followed', id),
    markAllReviewed: (ids) => markAll('reviewed', ids),
    recordSeen,
    /** The whole mark state, so a bulk change can be undone exactly. */
    snapshot: () => state,
    restore: (snap) => setState(snap),
    clear: () => setState((s) => ({ ...s, reviewed: {}, followed: {} })),
    /** "Mark all as caught up": today becomes the comparison day. */
    catchUp: () => setState((s) => ({ ...s, previousDay: today(), seenRecIds: [...new Set([...s.seenRecIds, ...s.seenRecToday])] })),
    hasMarks: Object.keys(state.reviewed).length + Object.keys(state.followed).length > 0,
  }), [state, toggle, markAll, recordSeen]);

  return <TrackingContext.Provider value={value}>{children}</TrackingContext.Provider>;
}
