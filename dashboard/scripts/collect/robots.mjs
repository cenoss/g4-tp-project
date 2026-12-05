// robots.txt: parsed once per site per run. A page is allowed only if every Anthropic crawler may read it.
import { BLOCKED_HOSTS, ROBOTS_AGENTS, USER_AGENT } from './config.mjs';

export const hostBlocked = (url) => {
  const host = new URL(url).hostname;
  return BLOCKED_HOSTS.some((b) => host === b || host.endsWith(`.${b}`));
};

/** Groups of rules by agent: [{ agents: ['*'], rules: [{ allow, path }] }]. */
export function parseRobots(text) {
  const groups = [];
  let cur = null;
  let sawRule = false;
  for (const raw of text.replace(/^﻿/, '').split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const val = m[2].trim();
    if (key === 'user-agent') {
      if (!cur || sawRule) { cur = { agents: [], rules: [] }; groups.push(cur); sawRule = false; }
      cur.agents.push(val.toLowerCase());
    } else if ((key === 'allow' || key === 'disallow') && cur) {
      sawRule = true;
      if (val !== '') cur.rules.push({ allow: key === 'allow', path: val }); // an empty Disallow allows everything
    }
  }
  return groups;
}

function pathRegex(pattern) {
  const end = pattern.endsWith('$');
  const body = (end ? pattern.slice(0, -1) : pattern).replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  return new RegExp(`^${body}${end ? '$' : ''}`);
}

/** Longest matching rule wins; Allow wins a tie; no matching rule means allowed. */
export function allowedFor(groups, agent, path) {
  const a = agent.toLowerCase();
  const specific = groups.filter((g) => g.agents.includes(a));
  const chosen = specific.length ? specific : groups.filter((g) => g.agents.includes('*'));
  let best = null;
  for (const g of chosen) {
    for (const r of g.rules) {
      if (!pathRegex(r.path).test(path)) continue;
      if (!best || r.path.length > best.path.length || (r.path.length === best.path.length && r.allow)) best = r;
    }
  }
  return best ? best.allow : true;
}

const cache = new Map(); // origin → { groups } | { failed: reason }
export const robotsReport = []; // one entry per site checked this run, for the run log

async function load(origin) {
  if (cache.has(origin)) return cache.get(origin);
  let entry;
  try {
    const res = await fetch(`${origin}/robots.txt`, { headers: { 'user-agent': USER_AGENT }, signal: AbortSignal.timeout(20000) });
    if (res.ok) entry = { groups: parseRobots(await res.text()) };
    else if (res.status >= 400 && res.status < 500) entry = { groups: [] }; // no robots.txt: nothing is disallowed
    else entry = { failed: `robots.txt → ${res.status}` };
  } catch (e) { entry = { failed: `robots.txt → ${e.message}` }; }
  cache.set(origin, entry);
  robotsReport.push({ origin, status: entry.failed ?? 'read', skipped: [] });
  return entry;
}

/** True if every Anthropic crawler may read `url`. Otherwise logs 'robots' and returns false. An unreadable robots.txt fails closed. */
export async function robotsAllows(url, log) {
  const u = new URL(url);
  const entry = await load(u.origin);
  const report = robotsReport.find((r) => r.origin === u.origin);
  if (entry.failed) { log('robots', `${url} skipped: ${entry.failed}`); return false; }
  const path = u.pathname + u.search;
  const blockedBy = ROBOTS_AGENTS.filter((a) => !allowedFor(entry.groups, a, path));
  if (!blockedBy.length) return true;
  report.skipped.push(path);
  log('robots', `${url} disallowed for ${blockedBy.join(', ')}`);
  return false;
}
