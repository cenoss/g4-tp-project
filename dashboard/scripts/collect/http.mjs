// The only way the collectors read a web page. It refuses blocked hosts, checks robots.txt, waits between
// requests to one host, and retries once (PRD §3.5: retry once, then skip and log).
import { USER_AGENT } from './config.mjs';
import { hostBlocked, robotsAllows } from './robots.mjs';

const lastHit = new Map();
const DELAY_MS = Number(process.env.COLLECT_DELAY_MS ?? 1000);
// An API key travels in the URL, so it is hidden wherever a URL is written to a log.
const redact = (url) => url.replace(/([?&]key=)[^&]+/g, '$1***');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function once(url, headers) {
  const res = await fetch(url, { headers: { 'user-agent': USER_AGENT, ...headers }, redirect: 'follow', signal: AbortSignal.timeout(30000) });
  return { ok: res.ok, status: res.status, text: res.ok ? await res.text() : '' };
}

/**
 * Reads one page as text, or returns null after logging why not. `log(kind, detail)` receives
 * 'blocked_host' | 'robots' | 'http_error'. No robots check for `api: true` (a documented API, not a crawl).
 */
export async function getText(url, log, { api = false, headers } = {}) {
  if (hostBlocked(url)) { log('blocked_host', redact(url)); return null; }
  if (!api && !(await robotsAllows(url, log))) return null;
  const host = new URL(url).host;
  for (let attempt = 0; attempt < 2; attempt++) {
    const wait = (lastHit.get(host) ?? 0) + DELAY_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastHit.set(host, Date.now());
    try {
      const r = await once(url, headers);
      if (r.ok) return r.text;
      if (r.status === 403) { log('site_blocked', `${redact(url)} → 403: the site refuses this agent; skipped, not worked around`); return null; }
      if (r.status < 500 && r.status !== 429) { log('http_error', `${redact(url)} → ${r.status}`); return null; }
    } catch (e) {
      if (attempt === 1) { log('http_error', `${redact(url)} → ${redact(e.message)}`); return null; }
    }
  }
  log('http_error', `${redact(url)} → failed twice`);
  return null;
}
