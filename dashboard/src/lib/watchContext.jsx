import { createContext, useContext, useMemo } from 'react';
import { useDash } from './dash.js';
import { useWatchData } from '../views/harbor/watch.js';

// The Watch Tower's moves and what hangs off them, computed once for the page and for the panels (any page can open a move).
const WatchContext = createContext(null);
export const useWatch = () => useContext(WatchContext);

export function WatchProvider({ children }) {
  const { data } = useDash();
  const latestBrief = useMemo(() => [...(data.watch_briefs ?? [])].sort((a, b) => a.week.localeCompare(b.week)).at(-1), [data.watch_briefs]);
  const watch = useWatchData(latestBrief);
  const value = useMemo(() => ({ watch, latestBrief }), [watch, latestBrief]);
  return <WatchContext.Provider value={value}>{children}</WatchContext.Provider>;
}
