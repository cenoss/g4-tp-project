import { useCallback, useEffect, useMemo, useRef } from 'react';
import './room.css';
import { useI18n } from '../lib/i18n.jsx';
import { useDash } from '../lib/dash.js';
import { useRoute } from '../lib/route.js';
import { displayOrder, queueCounts, reviewQueue } from '../lib/queue.js';
import { LiveContext, useLiveRegion } from './context.js';
import { useUnlocked } from './gateStore.js';
import GateScreen from './GateScreen.jsx';
import RoomFrame from './RoomFrame.jsx';
import QueueView from './QueueView.jsx';
import HistoryView from './HistoryView.jsx';
import { InboxPanel, RoomProvider, RunsPanel } from './slots.jsx';
import { useDecisionsLog } from './useDecisionsLog.js';
import { titleForId } from './labels.jsx';

const SECTIONS = new Set(['runs', 'inbox', 'history']);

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
  const section = SECTIONS.has(route.section) ? route.section : undefined;
  const log = useDecisionsLog();
  const items = useMemo(() => reviewQueue(allData ?? {}), [allData]);
  const ordered = useMemo(() => displayOrder(items, log.rows), [items, log.rows]);
  const counts = useMemo(() => queueCounts(items, log.rows, errors), [items, log.rows, errors]);
  const titleOf = useCallback((id) => titleForId(id, items, i18n, { short: true }), [items, i18n]);
  const onDataChanged = useCallback(() => { log.refetch(); }, [log.refetch]); // eslint-disable-line react-hooks/exhaustive-deps
  const loading = status === 'loading';
  const firstSection = useRef(true);
  useEffect(() => { if (firstSection.current) { firstSection.current = false; return; } focusRoomStart(); }, [section]);

  let view;
  if (section === 'history') view = <HistoryView log={log} items={items} />;
  else if (section === 'runs') view = <RunsPanel items={items} titleOf={titleOf} />;
  else if (section === 'inbox') view = <InboxPanel />;
  else view = <QueueView ordered={ordered} counts={counts} data={allData ?? {}} log={log} loading={loading} errors={errors} />;

  return (
    <RoomProvider reload={reload} onDataChanged={onDataChanged}>
      <RoomFrame section={section} counts={loading ? null : counts} titleOf={titleOf} display={display} onOpenSheet={onOpenSheet}>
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
