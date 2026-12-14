// "This week" in the control room: the weekly flow (PRD §5) as seven steps, each with its live count, its state and
// the room page where it is done. Pure: the counts come from the review queue, the job list and the H2 inbox count.
import { GATE_KINDS } from './roomNav.js';
import { queueCounts } from './queue.js';

/** The scheduled runs (backend config.SCHEDULE): weekday (Monday 0) and hour, Taipei time. */
export const SCHEDULE = { 'evidence-analyst': { day: 0, hour: 9 }, 'research-synthesist': { day: 0, hour: 9 }, 'business-strategist': { day: 0, hour: 9 } };

/** The next scheduled run of an agent, as a Taipei date (YYYY-MM-DD) and hour, from `now` (a Date). */
export function nextRun(agent, now = new Date()) {
  const s = SCHEDULE[agent];
  if (!s) return null;
  const taipei = new Date(now.getTime() + 8 * 3600e3); // read with the UTC getters: Taipei wall time
  const today = (taipei.getUTCDay() + 6) % 7;
  let ahead = (s.day - today + 7) % 7;
  if (ahead === 0 && taipei.getUTCHours() >= s.hour) ahead = 7;
  const d = new Date(Date.UTC(taipei.getUTCFullYear(), taipei.getUTCMonth(), taipei.getUTCDate() + ahead));
  return { date: d.toISOString().slice(0, 10), hour: s.hour };
}

function agentStep(id, agent, jobs) {
  if (!jobs) return { id, agent, state: 'unknown', count: null };
  const mine = jobs.filter((j) => j.agent === agent || (agent === 'evidence-analyst' && j.agent === 'npm' && j.script === 'collect'));
  const last = mine.find((j) => j.status !== 'queued') ?? null; // the job list is newest first
  if (mine.some((j) => j.status === 'running')) return { id, agent, state: 'running', count: null, last };
  const queued = mine.filter((j) => j.status === 'queued').length;
  return { id, agent, state: queued ? 'todo' : last ? 'clear' : 'idle', count: queued, last };
}

function gateStep(id, items, rows, errors) {
  const c = queueCounts(items.filter((i) => GATE_KINDS[id].includes(i.kind)), rows, errors);
  return { id, gate: id, state: c.open ? 'todo' : 'clear', count: c.open, needs: c.needsAction, changes: c.changes };
}

/**
 * The seven steps, in order. state: 'todo' (something waits here), 'running' (an agent is at work), 'clear' (nothing
 * waits), 'idle' (an agent that has not run yet), 'unknown' (no job list or inbox count: the read-only room). `current` is the first step that waits.
 */
export function pipelineSteps({ items = [], rows = [], errors = {}, jobs = null, inboxCount = null, briefs = [] }) {
  const latest = [...briefs].filter((b) => b.status !== 'rejected').sort((a, b) => a.week.localeCompare(b.week)).at(-1) ?? null;
  const steps = [
    agentStep('collect', 'evidence-analyst', jobs),
    { id: 'h2', gate: 'h2', state: inboxCount == null ? 'unknown' : inboxCount ? 'todo' : 'clear', count: inboxCount },
    agentStep('rate', 'research-synthesist', jobs),
    gateStep('h3', items, rows, errors),
    agentStep('advise', 'business-strategist', jobs),
    gateStep('h4', items, rows, errors),
    { id: 'published', state: latest ? (latest.status === 'approved' ? 'clear' : 'todo') : 'unknown', count: null, week: latest?.week ?? null },
  ];
  const current = steps.find((s) => s.state === 'running' || s.state === 'todo')?.id ?? null;
  return { steps, current };
}
