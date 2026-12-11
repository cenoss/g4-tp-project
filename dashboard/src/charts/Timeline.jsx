import { useRef, useState } from 'react';
import { useI18n } from '../lib/i18n.jsx';
import { usePanels } from '../panels/context.js';
import { useDash } from '../lib/dash.js';
import { ACTORS } from '../lib/model.js';
import { SIGNAL_TOKEN, useWidth } from './common.js';
import { PlatformLogo, hasLogo } from '../components/PlatformLogo.jsx';

const R = { high: 6.5, moderate: 5, low: 3.5 };

/**
 * Swim-lane timeline of verified moves, one lane per actor; a curve links a move to the move that answers it.
 * Shared by V3 (Analytics) and the Watch Tower on Harbor. `focus` / `onFocus` link it to a list or detail panel.
 */
export function TimelineLanes({ events, start, end, focus, onFocus, laneHeight = 34, tickEvery = 3 }) {
  const { t, pick, actor } = useI18n();
  const { tokens: tk } = useDash();
  const [ref, width] = useWidth();
  const { open } = usePanels();
  const svgRef = useRef(null);
  const [active, setActive] = useState(null);

  const lanes = ACTORS.filter((a) => events.some((e) => e.actor === a));
  const byId = new Map(events.map((e) => [e.event_id, e]));
  const LEFT = 104, RIGHT = 16, TOP = 26;
  const h = TOP + lanes.length * laneHeight + 8;
  const t0 = Date.parse(start), t1 = Date.parse(end);
  const x = (d) => LEFT + ((Date.parse(d) - t0) / (t1 - t0)) * (width - LEFT - RIGHT);
  const y = (a) => TOP + lanes.indexOf(a) * laneHeight + laneHeight / 2;

  const ticks = [];
  for (let d = new Date(`${start.slice(0, 7)}-01`); d.getTime() <= t1; d.setUTCMonth(d.getUTCMonth() + 1)) {
    const iso = d.toISOString().slice(0, 10);
    if (iso >= start && d.getUTCMonth() % tickEvery === 0) ticks.push(iso);
  }
  const links = events.filter((e) => e.responds_to && byId.has(e.responds_to));
  // One tab stop for all the dots; arrows move between them (left / right along a lane, up / down to the nearest dot in the next lane).
  const order = [...events].sort((a, b) => a.event_date.localeCompare(b.event_date) || a.event_id.localeCompare(b.event_id));
  const stop = active && byId.has(active) ? active : order[0]?.event_id;
  const move = (e, key) => {
    let next = null;
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      const lane = order.filter((o) => o.actor === e.actor);
      next = lane[lane.indexOf(e) + (key === 'ArrowRight' ? 1 : -1)];
      // Left of a lane's first dot is its label, which opens the actor.
      if (!next && key === 'ArrowLeft') { svgRef.current?.querySelector(`[data-lane="${e.actor}"]`)?.focus(); return; }
    } else {
      const li = lanes.indexOf(e.actor) + (key === 'ArrowDown' ? 1 : -1);
      const cand = order.filter((o) => o.actor === lanes[li]);
      next = cand.sort((a, b) => Math.abs(Date.parse(a.event_date) - Date.parse(e.event_date)) - Math.abs(Date.parse(b.event_date) - Date.parse(e.event_date)))[0];
    }
    if (next) { setActive(next.event_id); svgRef.current?.querySelector(`[data-ev="${next.event_id}"]`)?.focus(); }
  };

  // A lane label is an actor link, reached by the arrow keys (not a tab stop): Enter opens the Actor panel.
  const labelKey = (ev, a) => {
    if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); open('actor', a); return; }
    if (!ev.key.startsWith('Arrow')) return;
    ev.preventDefault();
    if (ev.key === 'ArrowRight') {
      const first = order.find((o) => o.actor === a);
      if (first) { setActive(first.event_id); svgRef.current?.querySelector(`[data-ev="${first.event_id}"]`)?.focus(); }
    } else if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') {
      const nb = lanes[lanes.indexOf(a) + (ev.key === 'ArrowDown' ? 1 : -1)];
      if (nb) svgRef.current?.querySelector(`[data-lane="${nb}"]`)?.focus();
    }
  };

  return (
    <div ref={ref} className="w-full">
      <svg ref={svgRef} width={width} height={h} role="group" aria-label={t('V3')}>
        {lanes.map((a, i) => (
          <g key={a}>
            <rect x={0} y={TOP + i * laneHeight} width={width} height={laneHeight} fill={a === 'ETtoday' ? tk['surface-2'] : 'transparent'} />
            <line x1={LEFT} x2={width - RIGHT} y1={y(a)} y2={y(a)} stroke={tk.grid} />
            <g
              data-lane={a} tabIndex={-1} role="link" aria-label={t('openActor', { who: actor(a) })} style={{ cursor: 'pointer' }}
              onClick={() => open('actor', a)} onKeyDown={(ev) => labelKey(ev, a)}
            >
              <rect x={0} y={TOP + i * laneHeight} width={LEFT - 4} height={laneHeight} fill="transparent" />
              {hasLogo(a) && <PlatformLogo name={a} x={8} y={y(a) - 7} size={14} />}
              <text x={hasLogo(a) ? 27 : 8} y={y(a) + 4} fontSize={12} fill={a === 'ETtoday' ? tk.ink : tk['ink-2']} fontWeight={a === 'ETtoday' ? 600 : 400}>{actor(a)}</text>
            </g>
          </g>
        ))}
        {ticks.map((d) => (
          <g key={d}>
            <line x1={x(d)} x2={x(d)} y1={TOP - 6} y2={h - 8} stroke={tk.grid} strokeDasharray="2 3" />
            <text x={x(d)} y={14} fontSize={11} fill={tk.muted} textAnchor="middle">{d.slice(0, 7)}</text>
          </g>
        ))}
        {links.map((e) => {
          const s = byId.get(e.responds_to);
          const x1 = x(s.event_date), y1 = y(s.actor), x2 = x(e.event_date), y2 = y(e.actor);
          const mx = (x1 + x2) / 2;
          const on = focus === e.event_id || focus === s.event_id;
          return (
            <g key={`l-${e.event_id}`}>
              <path d={`M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`} fill="none" stroke={on ? tk.ink : tk.muted} strokeWidth={on ? 1.8 : 1.2} strokeOpacity={on ? 0.9 : 0.6} />
              {Math.abs(x2 - x1) > 44 && Math.abs(y2 - y1) > 4 && <text x={mx} y={(y1 + y2) / 2 - 4} fontSize={10.5} fill={tk['ink-2']} textAnchor="middle" paintOrder="stroke" stroke={tk.surface} strokeWidth={3}>{t('dayShort', { n: e.lag_days })}</text>}
            </g>
          );
        })}
        {events.map((e) => (
          <circle
            key={e.event_id} cx={x(e.event_date)} cy={y(e.actor)} r={R[e.relevance]}
            fill={tk[SIGNAL_TOKEN[e.signal]]} stroke={focus === e.event_id ? tk.ink : tk.surface} strokeWidth={focus === e.event_id ? 2 : 1.5}
            data-ev={e.event_id} tabIndex={e.event_id === stop ? 0 : -1} role="button" aria-label={`${e.event_date} ${actor(e.actor)}: ${pick(e, 'summary')}`}
            onMouseEnter={() => onFocus?.(e.event_id)} onFocus={() => { setActive(e.event_id); onFocus?.(e.event_id); }} onClick={() => { setActive(e.event_id); onFocus?.(e.event_id, true); open('move', e.event_id); }}
            onKeyDown={(ev) => {
              if (ev.key.startsWith('Arrow')) { ev.preventDefault(); move(e, ev.key); }
              else if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); open('move', e.event_id); }
            }}
            style={{ cursor: 'pointer' }}
          >
            <title>{`${e.event_date} · ${actor(e.actor)}: ${pick(e, 'summary')}`}</title>
          </circle>
        ))}
      </svg>
    </div>
  );
}
