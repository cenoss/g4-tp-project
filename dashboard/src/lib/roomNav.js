// The control room's map: its tabs in the order of the weekly flow (PRD §5), the gate each review item belongs to,
// and where the room's older links now lead. Pure: the room, the shortcuts and the shortcut sheet all read it.
import { buildHash } from './route.js';

export const AGENT_IDS = ['evidence-analyst', 'research-synthesist', 'business-strategist'];
export const AGENT_NAME_KEY = { 'evidence-analyst': 'agentNameEvidence', 'research-synthesist': 'agentNameSynthesist', 'business-strategist': 'agentNameStrategist' };

/** The tabs, in order. `group` puts a tab under "Review gates" or "Agents". */
export const ROOM_TABS = [
  { id: undefined, key: 'roomOverview', group: null },
  { id: 'h2', key: 'roomH2', group: 'gates' },
  { id: 'h3', key: 'roomH3', group: 'gates' },
  { id: 'h4', key: 'roomH4', group: 'gates' },
  ...AGENT_IDS.map((id) => ({ id, key: AGENT_NAME_KEY[id], group: 'agents' })),
  { id: 'history', key: 'roomHistory', group: null },
];

/** Sections with a page but no tab: every sign-off in one list, and every job (scripts included). */
export const EXTRA_SECTIONS = ['queue', 'runs'];
export const ROOM_SECTIONS = new Set([...ROOM_TABS.map((s) => s.id).filter(Boolean), ...EXTRA_SECTIONS]);

/** The review gates for the queue's item kinds: H3 checks ratings, H4 what is published. */
export const GATE_KINDS = { h3: ['verdict', 'outlet'], h4: ['rec', 'brief'] };
export const gateOfKind = (kind) => Object.keys(GATE_KINDS).find((g) => GATE_KINDS[g].includes(kind)) ?? 'queue';

/** The link to one review item, inside its gate. */
export const itemHash = (id) => buildHash('review', gateOfKind(String(id).split(':')[0]), { item: id });

/** The agent whose page shows a job: its own, or All runs for scripts. */
export const jobSection = (job) => (AGENT_IDS.includes(job?.agent) ? job.agent : 'runs');

/**
 * Where an older room link leads now, or null when it is current. Before the gates had tabs, every item lived in one
 * queue (#/review?item=…, ?kind=, ?bucket=, ?who=) and the inbox was #/review/inbox.
 */
export function legacyRoomHash(section, query) {
  const q = new URLSearchParams(query);
  const qs = () => (q.toString() ? Object.fromEntries(q) : undefined);
  if (section === 'inbox') return buildHash('review', 'h2', qs());
  if (section) return null;
  const item = q.get('item');
  if (item) return buildHash('review', gateOfKind(item.split(':')[0]), qs());
  const kind = q.get('kind');
  if (kind) return buildHash('review', gateOfKind(kind), qs());
  if (q.get('bucket') || q.get('who')) return buildHash('review', 'queue', qs());
  return null;
}
