import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../lib/i18n.jsx';
import { usePanels } from '../panels/context.js';
import { coverageItems } from '../lib/viz.js';
import { SIGNAL_TOKEN } from './common.js';

/**
 * Shared pieces of the hand-drawn charts: the signal glyph (shape plus hue), the not-collected hatch, the one-tab-stop
 * roving keyboard model and the datum readout. Behaviour follows dataviz-interaction-spec §3.
 */

// ── Signal glyph: hue is never the only cue ──
// cooperation ● circle · competition ▲ triangle · both ◆ diamond · neutral ○ ring (muted stroke). High relevance: larger, ink outline.
export function SignalMark({ signal, x, y, size = 8, high = false, tk, dim = false, ...rest }) {
  const fill = tk[SIGNAL_TOKEN[signal]];
  const stroke = high ? tk.ink : signal === 'neutral' ? tk.muted : tk.surface;
  const sw = high || signal === 'neutral' ? 1.5 : 1.25;
  const r = size / 2;
  const R = size * 0.64;
  const common = { fill, stroke: dim ? tk.axis : stroke, strokeWidth: sw, opacity: dim ? 0.35 : 1, style: { transition: 'opacity var(--dur-fast)' }, ...rest };
  if (signal === 'competition') {
    const dx = R * 0.866;
    return <polygon points={`${x},${y - R} ${x + dx},${y + R / 2} ${x - dx},${y + R / 2}`} strokeLinejoin="round" {...common} />;
  }
  if (signal === 'both') return <polygon points={`${x},${y - R} ${x + R},${y} ${x},${y + R} ${x - R},${y}`} strokeLinejoin="round" {...common} />;
  return <circle cx={x} cy={y} r={r} {...common} />;
}

/** The focus / selected ring drawn round a mark. */
export const MarkRing = ({ x, y, r = 10, tk }) => <circle cx={x} cy={y} r={r} fill="none" stroke={tk.ink} strokeWidth={2} pointerEvents="none" />;

/** Diagonal hatch for periods the collection did not cover. Draw `<rect fill={`url(#${id})`}>`. */
export function HatchDefs({ id, tk }) {
  return (
    <defs>
      <pattern id={id} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <line x1="0" y1="0" x2="0" y2="7" stroke={tk.axis} strokeWidth="1.5" />
      </pattern>
    </defs>
  );
}
export const useHatchId = () => `hatch-${useId().replace(/:/g, '')}`;

// ── Roving keyboard model: one tab stop, arrows between marks, Enter opens, Esc hides the readout ──
export function useRoving({ ids, neighbor, onActivate, onEscape }) {
  const ref = useRef(null);
  const [active, setActive] = useState(null);
  const stop = active && ids.includes(active) ? active : ids[0] ?? null;
  const focusId = useCallback((id) => {
    setActive(id);
    ref.current?.querySelector(`[data-mid="${CSS.escape(id)}"]`)?.focus();
  }, []);
  const onKeyDown = (ev) => {
    const el = ev.target.closest?.('[data-mid]');
    if (!el || !ref.current?.contains(el)) return;
    const id = el.dataset.mid;
    if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); onActivate?.(id, ev); return; }
    if (ev.key === 'Escape') { onEscape?.(id); return; }
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
    const next = neighbor(id, ev.key);
    if (next === undefined) return;
    ev.preventDefault();
    if (next) focusId(next);
  };
  const onFocus = (ev) => {
    const el = ev.target.closest?.('[data-mid]');
    if (el) setActive(el.dataset.mid);
  };
  const markProps = (id) => ({ 'data-mid': id, tabIndex: id === stop ? 0 : -1, className: 'vz-mark' });
  return { ref, active: stop, focusId, onKeyDown, onFocus, markProps };
}

/** Which mark the readout belongs to, and whether it came from the pointer or the keyboard. */
export function useHot() {
  const [hot, setHot] = useState(null);
  const timer = useRef(null);
  const show = useCallback((id, by = 'pointer') => { clearTimeout(timer.current); setHot({ id, by }); }, []);
  const hide = useCallback((delay = 150) => { clearTimeout(timer.current); timer.current = setTimeout(() => setHot(null), delay); }, []);
  const keep = useCallback(() => clearTimeout(timer.current), []);
  const clear = useCallback(() => { clearTimeout(timer.current); setHot(null); }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return useMemo(() => ({ hot, show, hide, keep, clear }), [hot, show, hide, keep, clear]);
}

/**
 * Spread on a mark: pointer shows the readout at once, keyboard focus shows it too, a touch tap shows it first and a
 * second tap on the same mark activates. `activate` opens the record in the drawer.
 */
export function useMarkHandlers(hotApi, activate) {
  return (id) => ({
    onMouseEnter: () => hotApi.show(id, 'pointer'),
    onMouseLeave: () => hotApi.hide(),
    onFocus: (ev) => { if (ev.target.matches?.(':focus-visible')) hotApi.show(id, 'focus'); },
    onClick: (ev) => {
      if (ev.nativeEvent?.pointerType === 'touch' && hotApi.hot?.id !== id) { hotApi.show(id, 'touch'); return; }
      activate(id, ev);
    },
  });
}

/** The panel level currently open, so the mark it came from keeps its ring. */
export function useSelectedId(kind) {
  const { stack } = usePanels();
  const top = stack.at(-1);
  return top?.kind === kind ? top.id : null;
}

// ── Datum readout (the chart's tooltip): value first, then name, period, status, source; hint for the pointer ──
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export function Readout({ at, width, hotApi, children }) {
  const ref = useRef(null);
  const [size, setSize] = useState({ w: 260, h: 96 });
  useLayoutEffect(() => {
    if (ref.current) setSize({ w: ref.current.offsetWidth, h: ref.current.offsetHeight });
  }, [children, at?.x, at?.y]);
  if (!at) return null;
  const left = clamp(at.x + 16 + size.w > width - 4 ? at.x - 16 - size.w : at.x + 16, 4, Math.max(4, width - size.w - 4));
  const above = at.y - size.h - 14;
  const top = above >= -4 ? above : at.y + 18;
  return (
    <div
      ref={ref} className="readout" aria-hidden="true" style={{ left, top }}
      onMouseEnter={() => hotApi.keep()} onMouseLeave={() => hotApi.hide()}
    >
      {children}
    </div>
  );
}

/** Readout body in the order the spec fixes: title, values, status lines, source, hint. */
export function ReadoutBody({ title, sub, values = [], status = [], source, hint = true }) {
  const { t } = useI18n();
  return (
    <>
      <div className="readout-title">{title}{sub && <span className="text-muted tnum"> · {sub}</span>}</div>
      {values.map((v, i) => <div key={i} className="readout-row">{v}</div>)}
      {status.filter(Boolean).map((s, i) => <div key={i} className="readout-status">{s}</div>)}
      {source && <div className="readout-source">{source}</div>}
      {hint && <div className="readout-hint">{typeof hint === 'string' ? hint : t('clickToOpen')}</div>}
    </>
  );
}

/** Foot line: what the collection covered, generated from manifest.coverage. */
export function CoverageNote({ cov }) {
  const { t, actor } = useI18n();
  const items = coverageItems(cov);
  if (!items.length) return null;
  const parts = items.map((it) => (it.never
    ? t('covNever', { who: it.actors.map(actor).join(', ') })
    : t('covFrom', { who: it.actors.map(actor).join(', '), date: it.from })));
  return <span className="text-label text-muted">{t('covFoot', { list: parts.join(' · ') })}</span>;
}

/** The hatch swatch for legends. */
export function HatchKey({ children }) {
  return <span className="legend-item"><span className="key-hatch" aria-hidden />{children}</span>;
}

/** Legend entry for a signal: the glyph, drawn like the mark. */
export function SignalKey({ signal, children }) {
  return <span className={`legend-item sig-${signal}`}><span className="sig-dot" aria-hidden />{children}</span>;
}
