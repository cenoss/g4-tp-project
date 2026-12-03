import { useEffect, useState } from 'react';

// Shared Recharts props: recessive hairline grid/axes, muted 11px ticks.
export const axisProps = (tk) => ({
  stroke: tk.axis,
  tick: { fill: tk.muted, fontSize: 11 },
  tickLine: false,
});

export const gridProps = (tk) => ({ stroke: tk.grid, vertical: false });

export const MARGIN = { top: 8, right: 16, bottom: 4, left: 0 };

/** Pixel width of an element, so hand-drawn SVGs keep crisp 11–12px text at any size. */
export function useWidth(initial = 800) {
  // Callback ref, so the element is observed again whenever it remounts (e.g. after the table toggle).
  const [el, setEl] = useState(null);
  const [width, setWidth] = useState(initial);
  useEffect(() => {
    if (!el) return undefined;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(320, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return [setEl, width];
}

/** Signal → token name, shared by the timeline and the alliance map. */
export const SIGNAL_TOKEN = { cooperation: 'partner', competition: 'rival', both: 'both', neutral: 'neutral-1' };

/** Colour follows the outlet everywhere (C1, C3). */
export const OUTLET_TOKEN = { ETtoday: 'series-1', TVBS: 'series-2', SETN: 'series-3', NOWnews: 'series-4', 'Yahoo News': 'neutral-1', UDN: 'neutral-1', LTN: 'neutral-1' };
