import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Lighthouse, LocateFixed, Map as MapIcon, Minus, Plus, RotateCcw, RotateCw } from 'lucide-react';
import { EDGES, NODES, PLANE, UNIT, ZONES, anchorOf, arcSegments, connectionsOf, nodeById, topZoneOf, zoneById } from '../../lib/architecture.js';
import { prefersReducedMotion } from '../../lib/route.js';
import { ArchTile } from './logos.jsx';

/**
 * The 3D map (docs/redesign/architecture/03 §1, §3–5): CSS 3D transforms on HTML, no WebGL. A camera (perspective on the
 * stage, rotateX/rotateZ on .ar-cam) looks at a board of terraced plates; each part is a footprint plus an upright card
 * that turns to face the reader; connections are 3D arcs built from transformed strips. Text stays DOM text, so it is
 * crisp, translatable and reachable by keyboard and screen readers.
 */
export const CAMERA = { spin: -10, tilt: 50, zoom: 1 };
const TOP = { spin: 0, tilt: 0, zoom: 1 };
const LIMIT = { spin: [-40, 40], tilt: [0, 70], zoom: [0.7, 1.8] };
const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));
const W = PLANE.w * UNIT; const H = PLANE.h * UNIT;
const SPAN_W = W * 1.22; const SPAN_H = H * 1.02; // the board's on-screen size at the default camera, in plane pixels
const PANEL = 344; // the docked detail panel on a wide stage

const toneOf = (zoneId) => `var(--ar-${zoneById.get(zoneId).tone})`;
const ARCS = EDGES.map((e) => ({ ...e, tone: toneOf(topZoneOf(e.from)), segs: arcSegments(anchorOf(e.from), anchorOf(e.to)) }));

export function Scene({ T, selected, hot, onSelect, onEscape, panelOpen, focusRef, onDockable }) {
  const stageRef = useRef(null);
  const camRef = useRef(null);
  const buttons = useRef(new Map());
  const drag = useRef(null);
  const [cam, setCam] = useState(CAMERA);
  const [box, setBox] = useState({ w: 1000, h: 600 });
  const [focusId, setFocusId] = useState(selected ?? NODES[0].id);

  useLayoutEffect(() => {
    const el = stageRef.current;
    const ro = new ResizeObserver(([entry]) => setBox({ w: entry.contentRect.width, h: entry.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => { if (selected) setFocusId(selected); }, [selected]);

  // Fit the board to the stage, then keep cards readable: they grow back toward their own size, and on a small stage
  // they shrink to logo tiles (names stay in the panel and the List view). The panel docks over the stage only when the
  // board beside it keeps its names (fit ≥ READABLE); otherwise it sits under the stage. The page reads the same answer
  // (onDockable), so the CSS and this code never disagree.
  const READABLE = 0.6;
  const baseFit = Math.min(box.w / SPAN_W, box.h / SPAN_H);
  const dockable = Math.min((box.w - PANEL) / SPAN_W, box.h / SPAN_H) >= READABLE;
  const docked = dockable && panelOpen;
  const fit = docked ? Math.min((box.w - PANEL) / SPAN_W, box.h / SPAN_H) : baseFit;
  const compact = baseFit < READABLE;
  const inv = compact ? clamp(0.8 / fit, [1, 3.2]) : clamp(1 / fit, [1, 1.1]);
  useEffect(() => { onDockable?.(dockable); }, [dockable, onDockable]);

  const apply = (c) => { setCam({ spin: clamp(c.spin, LIMIT.spin), tilt: clamp(c.tilt, LIMIT.tilt), zoom: clamp(c.zoom, LIMIT.zoom) }); };
  const isTop = cam.tilt === 0 && cam.spin === 0;

  // Pointer: a horizontal drag turns the board; with a mouse a vertical drag tilts it. A touch that moves up or down is
  // left to the page (touch-action: pan-y), so a swipe still scrolls. A drag of more than 4 px is not a click.
  const onPointerDown = (e) => {
    if (e.button !== 0) return;
    drag.current = { x: e.clientX, y: e.clientY, start: cam, last: cam, moved: false, mouse: e.pointerType === 'mouse' };
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x; const dy = e.clientY - d.y;
    if (!d.moved) {
      if (Math.hypot(dx, dy) < 4) return;
      if (!d.mouse && Math.abs(dy) > Math.abs(dx)) { drag.current = null; return; }
      d.moved = true;
      stageRef.current.setPointerCapture(e.pointerId);
      stageRef.current.dataset.moving = '';
    }
    d.last = { ...d.start, spin: clamp(d.start.spin + dx * 0.25, LIMIT.spin), tilt: d.mouse ? clamp(d.start.tilt - dy * 0.25, LIMIT.tilt) : d.start.tilt };
    camRef.current.style.setProperty('--spin', `${d.last.spin}deg`);
    camRef.current.style.setProperty('--tilt', `${d.last.tilt}deg`);
  };
  const endDrag = () => {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    delete stageRef.current.dataset.moving;
    setCam(d.last);
    const stop = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
    window.addEventListener('click', stop, { capture: true, once: true });
    setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 0);
  };

  // Keyboard: the map is one Tab stop; the arrows move to the nearest part in that direction on screen (read from the
  // real positions, so it is right at any angle); Home/End jump to the first/last part; + − 0 zoom and reset.
  const move = (dir) => {
    const at = (id) => { const r = buttons.current.get(id)?.getBoundingClientRect(); return r ? [r.left + r.width / 2, r.top + r.height / 2] : null; };
    const from = at(focusId);
    if (!from) return;
    let best = null; let bestScore = Infinity;
    for (const n of NODES) {
      if (n.id === focusId) continue;
      const p = at(n.id);
      if (!p) continue;
      const dx = p[0] - from[0]; const dy = p[1] - from[1];
      const main = dir[0] ? dx * dir[0] : dy * dir[1];
      const side = Math.abs(dir[0] ? dy : dx);
      if (main <= 2) continue;
      const score = main + side * 2;
      if (score < bestScore) { bestScore = score; best = n.id; }
    }
    if (best) { setFocusId(best); buttons.current.get(best)?.focus(); }
  };
  const onKeyDown = (e) => {
    const k = e.key;
    const dirs = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (dirs[k]) { e.preventDefault(); move(dirs[k]); return; }
    if (k === 'Home' || k === 'End') {
      e.preventDefault();
      const id = (k === 'Home' ? NODES[0] : NODES.at(-1)).id;
      setFocusId(id); buttons.current.get(id)?.focus();
      return;
    }
    if (k === 'Escape') { if (onEscape()) e.preventDefault(); return; }
    if (k === '+' || k === '=') { e.preventDefault(); apply({ ...cam, zoom: cam.zoom + 0.2 }); }
    if (k === '-' || k === '_') { e.preventDefault(); apply({ ...cam, zoom: cam.zoom - 0.2 }); }
    if (k === '0') { e.preventDefault(); apply(CAMERA); }
  };

  useEffect(() => { if (focusRef) focusRef.current = (id) => { setFocusId(id); buttons.current.get(id)?.focus({ preventScroll: true }); }; }, [focusRef]);

  const camStyle = {
    '--spin': `${cam.spin}deg`, '--tilt': `${cam.tilt}deg`, '--zoom': cam.zoom, '--fit': fit, '--inv': inv,
    '--shift': docked ? `${-PANEL / 2 - 30}px` : '-30px',
  };
  const neighbours = useMemo(() => {
    if (!selected) return null;
    const { ins, outs } = connectionsOf(selected);
    return new Set([selected, ...ins.map((c) => c.other), ...outs.map((c) => c.other)]);
  }, [selected]);

  return (
    <div className="ar-stage" ref={stageRef} data-compact={compact || undefined} data-docked={docked || undefined} data-hot={hot ? '' : undefined}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={() => { drag.current = null; delete stageRef.current?.dataset.moving; }}>
      <div className="ar-cam" ref={camRef} style={camStyle} data-top={isTop || undefined}>
        <div className="ar-plane" style={{ width: W, height: H }} role="group" aria-label={T.mapLabel.replace('{n}', NODES.length)} onKeyDown={onKeyDown}>
          <div className="ar-sea" aria-hidden />
          {ZONES.map((z, i) => {
            const [x, y, w, h] = z.rect;
            const wall = z.z - (z.parent ? zoneById.get(z.parent).z : 0);
            return (
              <div key={z.id} className="ar-zone" data-zone={z.id} data-dashed={z.dashed || undefined} aria-hidden
                style={{ left: x * UNIT, top: y * UNIT, width: w * UNIT, height: h * UNIT, '--z': `${z.z}px`, '--wall': `${wall}px`, '--tone': `var(--ar-${z.tone})`, '--i': ZONES.length - i }}>
                {wall > 0 && <span className="ar-wall-r" />}
              </div>
            );
          })}
          {ZONES.map((z) => (
            <div key={z.id} className="ar-anchor" style={{ left: (z.rect[0] + 1.2) * UNIT, top: (z.rect[1] + z.rect[3] - 1) * UNIT, '--z': `${z.z + 1}px` }} aria-hidden>
              <div className="ar-up"><span className="ar-flag" style={{ '--tone': `var(--ar-${z.tone})` }}>{T.zones[z.id].name}</span></div>
            </div>
          ))}
          {ARCS.map((e) => (
            <div key={e.id} className="ar-edge" data-kind={e.kind} data-on={hot?.edges.has(e.id) || undefined} data-past={hot?.past?.has(e.id) || undefined}
              data-dim={(hot && !hot.edges.has(e.id) && !hot.past?.has(e.id)) || undefined} style={{ '--tone': e.tone }} aria-hidden>
              {e.segs.map((s, i) => (
                <span key={i} className="ar-seg" data-end={i === e.segs.length - 1 || undefined} data-start={(e.both && i === 0) || undefined}
                  style={{ left: s.x, top: s.y, width: s.len + 0.6, transform: `translateZ(${s.z}px) rotateZ(${s.az}deg) rotateY(${-s.el}deg)` }} />
              ))}
            </div>
          ))}
          <div className="ar-anchor" style={{ left: 79 * UNIT, top: 9 * UNIT, '--z': '85px' }} aria-hidden>
            <div className="ar-up"><span className="ar-lamp"><Lighthouse size={30} strokeWidth={1.6} /></span></div>
          </div>
          {NODES.map((n) => {
            const [x, y] = n.at;
            const zone = zoneById.get(n.zone);
            const label = T.partAria.replace('{name}', T.nodes[n.id].name).replace('{zone}', T.zones[n.zone].name)
              .replace('{n}', connectionsOf(n.id).ins.length + connectionsOf(n.id).outs.length);
            const isHot = hot ? hot.nodes.has(n.id) : neighbours ? neighbours.has(n.id) : false;
            const dim = (hot || neighbours) && !isHot;
            return (
              <div key={n.id} className="ar-anchor" style={{ left: x * UNIT, top: y * UNIT, '--z': `${zone.z + 1}px`, '--tone': `var(--ar-${zone.tone})` }}>
                <span className="ar-pad" data-on={selected === n.id || isHot || undefined} aria-hidden />
                <div className="ar-up">
                  <button type="button" className="ar-card" ref={(el) => { if (el) buttons.current.set(n.id, el); else buttons.current.delete(n.id); }}
                    tabIndex={focusId === n.id ? 0 : -1} aria-label={label} aria-pressed={selected === n.id}
                    data-hot={isHot || undefined} data-dim={dim || undefined} onFocus={() => setFocusId(n.id)} onClick={() => onSelect(n.id)}>
                    <ArchTile logo={n.logo} />
                    <span className="ar-name">{T.nodes[n.id].name}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="ar-cambar" role="group" aria-label={T.controls} onPointerDown={(e) => e.stopPropagation()}>
        <CamButton label={T.rotateLeft} onClick={() => apply({ ...cam, spin: cam.spin - 15 })}><RotateCcw size={16} /></CamButton>
        <CamButton label={T.rotateRight} onClick={() => apply({ ...cam, spin: cam.spin + 15 })}><RotateCw size={16} /></CamButton>
        <CamButton label={T.zoomOut} onClick={() => apply({ ...cam, zoom: cam.zoom - 0.2 })}><Minus size={16} /></CamButton>
        <CamButton label={T.zoomIn} onClick={() => apply({ ...cam, zoom: cam.zoom + 0.2 })}><Plus size={16} /></CamButton>
        <CamButton label={T.reset} onClick={() => apply(CAMERA)}><LocateFixed size={16} /></CamButton>
        <CamButton label={T.topView} pressed={isTop} onClick={() => apply(isTop ? CAMERA : TOP)}><MapIcon size={16} /></CamButton>
      </div>
    </div>
  );
}

function CamButton({ label, pressed, onClick, children }) {
  return (
    <button type="button" className="btn btn-md btn-secondary btn-icon ar-cambtn" aria-label={label} title={label} aria-pressed={pressed} onClick={onClick}>
      {children}
    </button>
  );
}

/** Reduced motion is read by CSS, and also here for the one thing CSS cannot stop: scrolling the panel into view. */
export const scrollBehavior = () => (prefersReducedMotion() ? 'auto' : 'smooth');
export { nodeById };
