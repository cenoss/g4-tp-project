import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import './room.css';
import { useI18n } from '../lib/i18n.jsx';
import { useDash } from '../lib/dash.js';
import { navigate, useRoute } from '../lib/route.js';
import { AGENT_IDS, GATE_KINDS, ROOM_SECTIONS, legacyRoomHash } from '../lib/roomNav.js';
import { displayOrder, queueCounts, reviewQueue } from '../lib/queue.js';
import { LiveContext, useLiveRegion } from './context.js';
import { useUnlocked } from './gateStore.js';
import GateScreen from './GateScreen.jsx';
import RoomFrame from './RoomFrame.jsx';
import QueueView from './QueueView.jsx';
import HistoryView from './HistoryView.jsx';
import GuideView from './GuideView.jsx';
import PipelineView from './PipelineView.jsx';
import AgentView from './AgentView.jsx';
import { InboxPanel, RoomProvider, RunsPanel } from './slots.jsx';
import { useDecisionsLog } from './useDecisionsLog.js';
import { titleForId } from './labels.jsx';


/** Puts focus on the sub-view's h1 (R5), or on the inspector title when a deep-linked item is open. */
// The room's lazy pieces may still be mounting, so it retries for a short while until focus has landed.
function focusRoomStart(tries = 20) {
  requestAnimationFrame(() => {
    const deep = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('item');
    const target = (deep && document.getElementById('rm-insp-title')) || document.querySelector('#main h1');
    if (target) { target.tabIndex = -1; target.focus({ preventScroll: true }); }
    if ((!target || document.activeElement !== target) && tries > 0) setTimeout(() => focusRoomStart(tries - 1), 50);
  });
}

function Room({ display, onOpenSheet }) {
  const i18n = useI18n();
  const { allData, errors, status, reload } = useDash();
  const route = useRoute();
  const section = ROOM_SECTIONS.has(route.section) ? route.section : undefined;
  // Older links (one queue for every item, #/review/inbox) lead to the tab that now holds them.
  const legacy = legacyRoomHash(route.section, route.query);
  useLayoutEffect(() => { if (legacy) navigate(legacy, { replace: true }); }, [legacy]);
  const log = useDecisionsLog();
  const items = useMemo(() => reviewQueue(allData ?? {}), [allData]);
  const ordered = useMemo(() => displayOrder(items, log.rows), [items, log.rows]);
  const counts = useMemo(() => queueCounts(items, log.rows, errors), [items, log.rows, errors]);
  // Each review gate's own list and counts (H3 ratings, H4 publication).
  const gates = useMemo(() => Object.fromEntries(Object.entries(GATE_KINDS).map(([g, kinds]) => {
    const list = ordered.filter((i) => kinds.includes(i.kind));
    return [g, { ordered: list, counts: queueCounts(items.filter((i) => kinds.includes(i.kind)), log.rows, errors) }];
  })), [ordered, items, log.rows, errors]);
  const titleOf = useCallback((id) => titleForId(id, items, i18n, { short: true }), [items, i18n]);
  const onDataChanged = useCallback(() => { log.refetch(); }, [log.refetch]); // eslint-disable-line react-hooks/exhaustive-deps
  const loading = status === 'loading';
  const firstSection = useRef(true);
  useEffect(() => { if (firstSection.current) { firstSection.current = false; return; } focusRoomStart(); }, [section]);

  let view;
  const queue = (g) => <QueueView key={g ?? 'all'} gate={g} ordered={g ? gates[g].ordered : ordered} counts={g ? gates[g].counts : counts}
    h3Open={gates.h3.counts.open} data={allData ?? {}} log={log} loading={loading} errors={errors} />;
  if (legacy) view = null;
  else if (section === 'history') view = <HistoryView log={log} items={items} />;
  else if (section === 'guide') view = <GuideView />;
  else if (section === 'runs') view = <RunsPanel items={items} titleOf={titleOf} />;
  else if (section === 'h2') view = <InboxPanel />;
  else if (section === 'h3' || section === 'h4') view = queue(section);
  else if (section === 'queue') view = queue(null);
  else if (AGENT_IDS.includes(section)) view = <AgentView key={section} agent={section} items={items} titleOf={titleOf} />;
  else view = <PipelineView items={items} log={log} errors={errors} data={allData ?? {}} />;

  return (
    <RoomProvider reload={reload} onDataChanged={onDataChanged}>
      <RoomFrame section={section} counts={loading ? null : counts} gateCounts={loading ? null : gates} titleOf={titleOf} display={display} onOpenSheet={onOpenSheet}>
        {view}
      </RoomFrame>
    </RoomProvider>
  );
}

/** The analysts' control room: the access-code gate, then the room (its own frame inside the shared providers). */
export default function ControlRoom({ display, onOpenSheet }) {
  const unlocked = useUnlocked();
  const live = useLiveRegion();
  const justUnlocked = useRef(false);
  useEffect(() => {
    if (unlocked && justUnlocked.current) { justUnlocked.current = false; focusRoomStart(); }
  }, [unlocked]);
  return (
    <div className="rm-scope">
      <LiveContext.Provider value={live}>
        {unlocked
          ? <Room display={display} onOpenSheet={onOpenSheet} />
          : <GateScreen display={display} onUnlocked={() => { justUnlocked.current = true; }} />}
      </LiveContext.Provider>
    </div>
  );
}
