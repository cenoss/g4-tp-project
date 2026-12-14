// The review API on Cloudflare: this Worker fronts one container (the FastAPI + Hermes image in ../Dockerfile)
// and gives it the D1 database. Everything the control room sends goes to the one container named "main".
//
//   browser ──► Worker ──► ReviewApi (Durable Object) ──► container :8000
//   container ──► http://d1.internal/query ──► D1Gateway ──► D1 (env.DB)
//   cron (Mondays and Fridays 01:00 UTC = 09:00 Taipei) ──► container /internal/weekly
import { DurableObject, WorkerEntrypoint } from 'cloudflare:workers';

const PORT = 8000;
// Sleep after 10 quiet minutes (to keep the bill down). Requests renew it, including the control room's polling while
// it is open; a job cut off by sleep is marked failed at the next start and can be run again.
const IDLE_MS = 10 * 60 * 1000;
const READY_MS = 360 * 1000; // a cold start may first fetch the image onto the machine; then the API answers in seconds
// Worker secrets and vars the container needs. Nothing else of the Worker's env reaches it.
const PASS = ['OPENROUTER_API_KEY', 'GITHUB_TOKEN', 'SESSION_SECRET', 'YOUTUBE_API_KEY', 'REQUIRED_APPROVALS', 'ALLOWED_ORIGINS',
  'HERMES_MODEL', 'HERMES_FALLBACK_MODEL', 'GITHUB_REPO', 'GITHUB_BRANCH'];

const main = (env) => env.REVIEW_API.getByName('main');

// Reached only by the container (an outbound intercept), never from the internet.
export class D1Gateway extends WorkerEntrypoint {
  async fetch(request) {
    const path = new URL(request.url).pathname;
    if (request.method !== 'POST' || path !== '/query') return new Response('Not found', { status: 404 });
    const { statements } = await request.json();
    try {
      // A batch is one transaction: all of it applies, or none.
      const out = await this.env.DB.batch(statements.map((s) => this.env.DB.prepare(s.sql).bind(...(s.params || []))));
      return Response.json({ results: out.map((r) => r.results ?? []) });
    } catch (e) {
      return new Response(String(e?.message ?? e), { status: 500 });
    }
  }
}

export class ReviewApi extends DurableObject {
  async fetch(request) {
    const url = new URL(request.url);
    // Concurrent requests share one start.
    this.starting ??= this.start().finally(() => { this.starting = undefined; });
    await this.starting;
    url.protocol = 'http:';
    url.host = 'container';
    const forwarded = new Request(url, request);
    forwarded.headers.delete('host');
    return this.ctx.container.getTcpPort(PORT).fetch(forwarded);
  }

  async start() {
    const c = this.ctx.container;
    // A container started by an earlier deploy keeps its old image and settings while requests keep it awake. Replace
    // it on the first request after a deploy, unless a job is running (then the next request after the job checks again).
    const version = this.env.CF_VERSION_METADATA?.id;
    if (c.running && version && (await this.ctx.storage.get('version')) !== version && !(await this.busy())) {
      await c.destroy('new deploy');
    }
    if (!c.running) {
      await c.interceptOutboundHttp('d1.internal', this.ctx.exports.D1Gateway({ props: {} }));
      const env = { DATABASE: 'd1' };
      for (const k of PASS) if (this.env[k] != null && this.env[k] !== '') env[k] = String(this.env[k]);
      c.start({ image: c.images.api, instance: 'standard-1', enableInternet: true, env });
      if (version) await this.ctx.storage.put('version', version);
    }
    await c.setInactivityTimeout(IDLE_MS);
    const port = c.getTcpPort(PORT);
    const end = Date.now() + READY_MS;
    let last;
    while (Date.now() < end) {
      try {
        const r = await port.fetch('http://container/api/status', { signal: AbortSignal.timeout(2000) });
        await r.body?.cancel();
        if (r.ok) return;
        last = new Error(`status ${r.status}`);
      } catch (e) {
        last = e;
      }
      await scheduler.wait(1000);
    }
    throw new Error('The review API did not start', { cause: last });
  }

  // True when the running container has a job in progress (or does not answer: then leave it alone).
  async busy() {
    try {
      const r = await this.ctx.container.getTcpPort(PORT).fetch('http://container/api/status', { signal: AbortSignal.timeout(5000) });
      return r.ok ? (await r.json()).running != null : true;
    } catch {
      return true;
    }
  }
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    // Internal routes (the cron's) are never reachable from outside.
    if (path.startsWith('/internal/') || path.startsWith('/__')) return new Response('Not found', { status: 404 });
    try {
      return await main(env).fetch(request);
    } catch (e) {
      console.error('review api unavailable', e);
      return Response.json({ ok: false, error: 'The review service is starting or unavailable. Try again in a minute.',
        code: 'unavailable' }, { status: 503 });
    }
  },

  // The scheduled runs, Monday 09:00, 09:20 and 09:40 Taipei: the Evidence Analyst (collect, then tag), then, once
  // the collected rows are checked at H2, the Research Synthesist and the Business Strategist (the brief for last
  // week). Nobody has the room open then, so each cron calls again every minute while a run is going or one is still
  // due, for at most 14 minutes; the next cron picks up where it ended. Runs waiting for H2 start when Peter applies
  // the rows (the room keeps the API awake then). A run still going ends within the container's idle limit.
  async scheduled(_event, env, ctx) {
    ctx.waitUntil((async () => {
      const call = () => main(env).fetch('http://do/internal/weekly', { method: 'POST', headers: { 'x-cron-key': env.SESSION_SECRET } })
        .then((x) => x.json()).catch((e) => ({ error: String(e) }));
      for (let i = 0; i < 15; i++) {
        if (i) await scheduler.wait(60_000);
        const s = await call();
        console.log('scheduled:', JSON.stringify(s));
        if (!s.pending) break;
      }
    })());
  },
};
