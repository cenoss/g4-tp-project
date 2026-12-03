import { useCallback, useEffect, useState } from 'react';

/**
 * Personal marks on Harbor, kept in this browser only: moves the reader has reviewed and action cards
 * they have followed up. Nothing here is shared with the team or written to the data files.
 * If storage is blocked the marks still work for the visit; they are just not kept.
 */
const STORAGE_KEY = 'psd.tracking.v1';
const EMPTY = { reviewed: {}, followed: {}, lastVisit: null };

const read = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return raw && typeof raw === 'object' ? { ...EMPTY, ...raw } : EMPTY;
  } catch { return EMPTY; }
};
const write = (state) => {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* storage unavailable */ }
};
const today = () => new Date().toISOString().slice(0, 10);

// The previous visit is read once per page load, before this visit is stamped, so "new" stays stable
// while the page is open (and React's double mount in development does not erase it).
const PREVIOUS_VISIT = read().lastVisit;
write({ ...read(), lastVisit: today() });

export function useTracking() {
  const [state, setState] = useState(read);
  useEffect(() => { write({ ...state, lastVisit: today() }); }, [state]);

  const toggle = useCallback((kind, id) => setState((s) => {
    const next = { ...s[kind] };
    if (next[id]) delete next[id]; else next[id] = today();
    return { ...s, [kind]: next };
  }), []);
  const markAll = useCallback((kind, ids) => setState((s) => ({
    ...s, [kind]: { ...s[kind], ...Object.fromEntries(ids.filter((id) => !s[kind][id]).map((id) => [id, today()])) },
  })), []);
  const clear = useCallback(() => setState({ ...EMPTY }), []);

  return {
    reviewed: state.reviewed,
    followed: state.followed,
    previousVisit: PREVIOUS_VISIT,
    /** A move is new when it was checked (or, failing that, happened) after the reader's previous visit. */
    isNew: (e) => !!PREVIOUS_VISIT && (e.checked_date ?? e.event_date) > PREVIOUS_VISIT,
    toggleReviewed: (id) => toggle('reviewed', id),
    toggleFollowed: (id) => toggle('followed', id),
    markAllReviewed: (ids) => markAll('reviewed', ids),
    clear,
    hasMarks: Object.keys(state.reviewed).length + Object.keys(state.followed).length > 0,
  };
}
