import { useMemo, useRef, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, Route, X } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { setQuery, useRoute } from '../lib/route.js';
import { Header, Segmented } from '../components/ui.jsx';
import { JOURNEYS, LAYERS, NODES, STACK, ZONES, connectionsOf, edgeById, journeysThrough, nodeById, stackById, topZoneOf, usedIn, zoneById } from '../lib/architecture.js';
import { ARCH_TEXT } from '../lib/architectureText.js';
import { Scene, scrollBehavior } from './architecture/Scene.jsx';
import { ArchTile } from './architecture/logos.jsx';
import './architecture/architecture.css';

const fill = (s, vars) => s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
const narrowScreen = () => window.matchMedia?.('(max-width: 639.98px)').matches;
// Reading order for the List view and the stack index: from the sources to the site, as the data travels.
const LIST_ORDER = ['sources', 'cloudflare', 'container', 'ai', 'github', 'shipyard', 'site', 'offshore'];

/**
 * Architecture (#/architecture): how ET Lighthouse is put together, as an interactive 3D map with an equivalent List
 * view, five "Follow the data" journeys and the whole tech stack. State lives in the URL (?node=, ?journey=&step=,
 * ?view=), so any view can be linked; the camera does not. Design: docs/redesign/architecture/00–03.
 */
export default function Architecture() {
  const { lang } = useI18n();
  const T = ARCH_TEXT[lang] ?? ARCH_TEXT.en;
  const { query } = useRoute();
  const focusRef = useRef(null);
  const panelRef = useRef(null);
  const [dockable, setDockable] = useState(false);

  const view = ['map', 'list'].includes(query.get('view')) ? query.get('view') : narrowScreen() ? 'list' : 'map';
  const selected = nodeById.has(query.get('node')) ? query.get('node') : null;
  const journey = JOURNEYS.find((j) => j.id === query.get('journey')) ?? null;
  const step = journey ? Math.min(journey.steps.length, Math.max(1, Number(query.get('step')) || 1)) : 0;

  // What is lit: a journey lights its current connection (and dims what came before); a selection lights its links.
  const hot = useMemo(() => {
    if (journey) {
      const e = edgeById.get(journey.steps[step - 1]);
      return { edges: new Set([e.id]), past: new Set(journey.steps.slice(0, step - 1)), nodes: new Set([e.from, e.to]) };
    }
    if (selected) {
      const { ins, outs } = connectionsOf(selected);
      return { edges: new Set([...ins, ...outs].map((c) => c.edge.id)), nodes: new Set([selected, ...ins.map((c) => c.other), ...outs.map((c) => c.other)]) };
    }
    return null;
  }, [journey, step, selected]);

  // Focus never drops to the page: a part picked from the panel, the index or the list takes focus on the map (its
  // card) or in the List (its name); closing the panel returns focus to the part that was open.
  const focusPart = (id) => requestAnimationFrame(() => {
    if (view === 'map') { focusRef.current?.(id); return; }
    const row = document.getElementById(`ar-part-${id}`);
    row?.scrollIntoView({ block: 'nearest', behavior: scrollBehavior() });
    row?.querySelector('.ar-list-pick')?.focus({ preventScroll: true });
  });
  const select = (id, { from } = {}) => {
    const was = selected;
    setQuery({ node: id, journey: null, step: null });
    if (!id) { if (was) focusPart(was); return; }
    if (from === 'panel' || from === 'index') focusPart(id);
    // Not docked beside the map: the panel sits under the stage, so bring it into view.
    if (view === 'map' && !dockable) requestAnimationFrame(() => panelRef.current?.scrollIntoView({ block: 'nearest', behavior: scrollBehavior() }));
  };
  const startJourney = (id, at = 1) => setQuery({ journey: id, step: at, node: null });
  const goStep = (n) => setQuery({ step: n });
  const escape = () => {
    if (journey) { setQuery({ journey: null, step: null }); return true; }
    if (selected) { setQuery({ node: null }); return true; }
    return false;
  };

  const stepText = journey ? T.journeys[journey.id].steps[step - 1] : '';

  return (
    <div className="ar-page space-y-5">
      <Header level={1} title={T.title} desc={T.lead} />

      <div className="ar-toolbar">
        <Segmented label={T.viewLabel} value={view} onChange={(v) => setQuery({ view: v })}
          options={[{ value: 'map', label: T.map }, { value: 'list', label: T.list }]} />
        {view === 'map' && <p className="text-meta text-muted">{T.hint}</p>}
      </div>

      <section className="ar-follow card" aria-labelledby="ar-follow-h">
        <div className="ar-follow-head">
          <h2 id="ar-follow-h" className="ar-follow-title"><Route size={16} aria-hidden />{T.follow}</h2>
          <div className="ar-journeys">
            <Segmented size="sm" label={T.follow} value={journey?.id} onChange={(id) => (journey?.id === id ? escape() : startJourney(id))}
              options={JOURNEYS.map((j) => ({ value: j.id, label: T.journeys[j.id].name }))} />
          </div>
        </div>
        {journey && (
          <div className="ar-stepper">
            <button type="button" className="btn btn-md btn-secondary btn-icon" aria-label={T.prev} title={T.prev} disabled={step <= 1} onClick={() => goStep(step - 1)}><ChevronLeft size={16} aria-hidden /></button>
            <span className="ar-stepcount">{fill(T.step, { n: step, total: journey.steps.length })}</span>
            <button type="button" className="btn btn-md btn-secondary btn-icon" aria-label={T.next} title={T.next} disabled={step >= journey.steps.length} onClick={() => goStep(step + 1)}><ChevronRight size={16} aria-hidden /></button>
            <p className="ar-steptext">{stepText}</p>
            <button type="button" className="btn btn-sm btn-ghost" onClick={escape}>{T.stopJourney}</button>
          </div>
        )}
      </section>

      <p className="sr-only" aria-live="polite">
        {journey ? fill(T.stepSaid, { n: step, total: journey.steps.length, text: stepText }) : selected ? fill(T.selected, { name: T.nodes[selected].name }) : ''}
      </p>

      <div className="ar-main" data-view={view} data-open={selected ? '' : undefined} data-docked={(view === 'map' && dockable && selected) || undefined}>
        {view === 'map'
          ? <Scene T={T} selected={selected} hot={hot} onSelect={(id) => select(id === selected ? null : id)} onEscape={escape} panelOpen={!!selected} focusRef={focusRef} onDockable={setDockable} />
          : <ListView T={T} selected={selected} hot={hot} onSelect={(id) => select(id, { from: 'panel' })} />}
        <aside className="ar-panel card" ref={panelRef} aria-labelledby={selected ? 'ar-panel-h' : undefined} aria-label={selected ? undefined : T.panelLabel}>
          {selected
            ? <Panel T={T} id={selected} onSelect={(id) => select(id, { from: 'panel' })} onClose={() => select(null)} onJourney={startJourney} />
            : <EmptyPanel T={T} />}
        </aside>
      </div>

      <StackIndex T={T} selected={selected} onSelect={(id) => select(id, { from: 'index' })} />
    </div>
  );
}

function zoneLabel(T, id) {
  const n = nodeById.get(id);
  const top = topZoneOf(id);
  return top === n.zone ? T.zones[top].name : `${T.zones[top].name} · ${T.zones[n.zone].name}`;
}

function Panel({ T, id, onSelect, onClose, onJourney }) {
  const n = nodeById.get(id);
  const text = T.nodes[id];
  const { ins, outs } = connectionsOf(id);
  const journeys = journeysThrough(id);
  return (
    <div className="ar-panel-body" style={{ '--tone': `var(--ar-${zoneById.get(n.zone).tone})` }}>
      <div className="ar-panel-top">
        <p className="ar-eyebrow">{zoneLabel(T, id)}</p>
        <button type="button" className="btn btn-sm btn-ghost btn-icon" aria-label={T.clear} title={T.clear} onClick={onClose}><X size={16} aria-hidden /></button>
      </div>
      <h2 id="ar-panel-h" className="ar-panel-name"><ArchTile logo={n.logo} size="lg" />{text.name}</h2>
      <p className="text-body text-ink">{text.role}</p>
      <p className="desc text-meta text-ink-2">{text.facts}</p>

      {n.stack.length > 0 && (
        <div>
          <h3 className="ar-h3">{T.builtWith}</h3>
          <ul className="ar-chips">
            {n.stack.map((s) => <li key={s} className="ar-chip"><ArchTile logo={stackById.get(s).logo} size="sm" />{stackById.get(s).name}</li>)}
          </ul>
        </div>
      )}

      <Links T={T} title={T.receives} links={ins} icon={ArrowDownLeft} onSelect={onSelect} />
      <Links T={T} title={T.sends} links={outs} icon={ArrowUpRight} onSelect={onSelect} />

      {journeys.length > 0 && (
        <div>
          <h3 className="ar-h3">{T.inJourneys}</h3>
          <ul className="ar-chips">
            {journeys.map((j) => {
              const at = JOURNEYS.find((x) => x.id === j).steps.findIndex((s) => { const e = edgeById.get(s); return e.from === id || e.to === id; }) + 1;
              return <li key={j}><button type="button" className="ar-chip ar-chip-btn" onClick={() => onJourney(j, at)}><Route size={13} aria-hidden />{T.journeys[j].name}</button></li>;
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

function Links({ T, title, links, icon: Icon, onSelect }) {
  if (!links.length) return null;
  return (
    <div>
      <h3 className="ar-h3">{title}</h3>
      <ul className="ar-links">
        {links.map(({ edge, other }) => (
          <li key={`${edge.id}-${other}`}>
            <button type="button" className="ar-link" onClick={() => onSelect(other)}>
              <Icon size={14} className="text-muted" aria-hidden />
              <ArchTile logo={nodeById.get(other).logo} size="sm" />
              <span className="ar-link-name">{T.nodes[other].name}</span>
              <span className="ar-link-verb">{T.edges[edge.id]}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function EmptyPanel({ T }) {
  const kinds = [['live', 'request'], ['schedule', 'schedule'], ['offline', 'offline']];
  return (
    <div className="ar-panel-body">
      <p className="text-meta text-ink-2">{T.pickPart}</p>
      <div>
        <h3 className="ar-h3">{T.legend}</h3>
        <ul className="ar-legend">
          {kinds.map(([cls, k]) => <li key={k}><span className="ar-key" data-kind={cls} aria-hidden />{k === 'request' ? `${T.kinds.data} · ${T.kinds.request} · ${T.kinds.publish}` : T.kinds[k]}</li>)}
        </ul>
        <ul className="ar-legend ar-zonekeys">
          {ZONES.filter((z) => !z.parent).map((z) => <li key={z.id}><span className="ar-swatch" style={{ '--tone': `var(--ar-${z.tone})` }} data-dashed={z.dashed || undefined} aria-hidden />{T.zones[z.id].name}</li>)}
        </ul>
      </div>
    </div>
  );
}

/** The accessible equivalent of the map: every zone, part, technology and connection as plain lists. */
function ListView({ T, selected, hot, onSelect }) {
  return (
    <div className="ar-list">
      {LIST_ORDER.map((zid) => {
        const zone = zoneById.get(zid);
        const parts = NODES.filter((n) => n.zone === zid);
        return (
          <section key={zid} className="ar-list-zone" style={{ '--tone': `var(--ar-${zone.tone})` }} aria-labelledby={`ar-zone-${zid}`}>
            <h3 id={`ar-zone-${zid}`} className="ar-list-zname">{zone.parent ? `${T.zones[zone.parent].name} · ` : ''}{T.zones[zid].name}
              <span className="ar-list-count">{fill(T.listZoneParts, { n: parts.length })}</span></h3>
            <p className="desc text-meta text-muted">{T.zones[zid].desc}</p>
            <ul className="ar-list-parts">
              {parts.map((n) => {
                const { ins, outs } = connectionsOf(n.id);
                return (
                  <li key={n.id} id={`ar-part-${n.id}`} className="ar-list-part" data-on={selected === n.id || hot?.nodes.has(n.id) || undefined}>
                    <h4 className="ar-list-pname">
                      <button type="button" className="ar-list-pick" aria-pressed={selected === n.id} onClick={() => onSelect(n.id)}>
                        <ArchTile logo={n.logo} />{T.nodes[n.id].name}
                      </button>
                    </h4>
                    <p className="text-meta text-ink-2">{T.nodes[n.id].role}</p>
                    {n.stack.length > 0 && <p className="text-meta text-muted"><span className="font-semibold text-ink-2">{T.builtWith}: </span>{n.stack.map((s) => stackById.get(s).name).join(', ')}</p>}
                    <ListLinks T={T} title={T.receives} links={ins} onSelect={onSelect} />
                    <ListLinks T={T} title={T.sends} links={outs} onSelect={onSelect} />
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function ListLinks({ T, title, links, onSelect }) {
  if (!links.length) return null;
  return (
    <p className="text-meta text-muted ar-list-links">
      <span className="font-semibold text-ink-2">{title}: </span>
      {links.map(({ edge, other }, i) => (
        <span key={`${edge.id}-${other}`}>{i > 0 && ', '}
          <button type="button" className="ar-inline" onClick={() => onSelect(other)}>{T.nodes[other].name}</button> ({T.edges[edge.id]})
        </span>
      ))}
    </p>
  );
}

/** Every technology, by layer, with the parts that use it (02-ui-design §5, 01-ux-research §4). */
function StackIndex({ T, selected, onSelect }) {
  return (
    <section className="card ar-index" aria-labelledby="ar-index-h">
      <Header title={T.stackTitle} desc={T.stackSub} id="ar-index-h" />
      <div className="ar-index-grid">
        {LAYERS.map((layer) => (
          <div key={layer} className="ar-index-layer">
            <h3 className="ar-h3">{T.layers[layer]}</h3>
            <ul>
              {STACK.filter((s) => s.layer === layer).map((s) => (
                <li key={s.id} className="ar-index-item">
                  <span className="ar-index-name"><ArchTile logo={s.logo} size="sm" />{s.name}</span>
                  <span className="ar-index-used">
                    <span className="sr-only">{T.usedIn}: </span>
                    {usedIn(s.id).map((id) => (
                      <button key={id} type="button" className="ar-inline" aria-pressed={selected === id} onClick={() => onSelect(id)}>{T.nodes[id].name}</button>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

