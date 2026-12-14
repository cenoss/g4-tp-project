// The control room's map: its tabs in the order of the weekly flow (PRD §5), the gate each review item belongs to,
// and where the room's older links now lead. Pure: the room, the shortcuts and the shortcut sheet all read it.
import { buildHash } from './route.js';

export const AGENT_IDS = ['evidence-analyst', 'research-synthesist', 'business-strategist'];
export const AGENT_NAME_KEY = { 'evidence-analyst': 'agentNameEvidence', 'research-synthesist': 'agentNameSynthesist', 'business-strategist': 'agentNameStrategist' };

/**
 * The tabs, in order. The weekly flow (`step` 1-6) runs agent, then the gate that checks its work, three times, the
 * same order as This week; `kind` tells an agent's page from a review gate's.
 */
export const ROOM_TABS = [
  { id: undefined, key: 'roomOverview', kind: 'home' },
  { id: 'evidence-analyst', key: AGENT_NAME_KEY['evidence-analyst'], kind: 'agent', step: 1, does: 'step_collect' },
  { id: 'h2', key: 'roomH2', kind: 'gate', step: 2 },
  { id: 'research-synthesist', key: AGENT_NAME_KEY['research-synthesist'], kind: 'agent', step: 3, does: 'step_rate' },
  { id: 'h3', key: 'roomH3', kind: 'gate', step: 4 },
  { id: 'business-strategist', key: AGENT_NAME_KEY['business-strategist'], kind: 'agent', step: 5, does: 'step_advise' },
  { id: 'h4', key: 'roomH4', kind: 'gate', step: 6 },
  { id: 'history', key: 'roomHistory', kind: 'record' },
];

/** Sections with a page but no tab: every sign-off in one list, and every job (scripts included). */
export const EXTRA_SECTIONS = ['queue', 'runs', 'guide'];
export const ROOM_SECTIONS = new Set([...ROOM_TABS.map((s) => s.id).filter(Boolean), ...EXTRA_SECTIONS]);

/** The review gates for the queue's item kinds: H3 checks ratings, H4 what is published. */
export const GATE_KINDS = { h3: ['verdict', 'outlet'], h4: ['rec', 'brief'] };
export const gateOfKind = (kind) => Object.keys(GATE_KINDS).find((g) => GATE_KINDS[g].includes(kind)) ?? 'queue';

/**
 * Colour stages (room.css paints them): the week overview, the agents, each human gate, and the record (history and
 * the all-sign-offs list). Every page, rail entry, pipeline step and item names its stage with data-stage.
 */
export const STAGES = ['week', 'agent', 'h2', 'h3', 'h4', 'record'];
export function stageOf(section) {
  if (!section || section === 'guide') return 'week';
  if (AGENT_IDS.includes(section) || section === 'runs') return 'agent';
  if (section === 'h2' || section === 'h3' || section === 'h4') return section;
  return 'record';
}
/** The pipeline's steps (lib/pipeline.js ids) by stage. */
export const STEP_STAGE = { collect: 'agent', h2: 'h2', rate: 'agent', h3: 'h3', advise: 'agent', h4: 'h4', published: 'week' };
/** An item's stage is its gate's: verdicts and outlets H3, cards and briefs H4, inbox moves and figures H2. */
export const stageOfKind = (kind) => Object.keys(GATE_KINDS).find((g) => GATE_KINDS[g].includes(kind)) ?? 'h2';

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
