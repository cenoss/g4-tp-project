// The Architecture page's model (#/architecture): every zone, part, technology, connection and journey, in one place.
// Pure data, no text (that is lib/architectureText.js, en + zh) and no icons (views/architecture/logos.jsx), so
// architecture.test.mjs checks it under `npm test`. Design: docs/redesign/architecture/00–03.
//
// Coordinates are board units on a PLANE.w × PLANE.h board, "from sea to lamp": the sources sit at the front (bottom),
// the site with its lamp at the back (top). A zone's rect is [x, y, w, h]; a part sits at [x, y] inside its zone.
// logo: a simple-icons export name (si…), `lucide:<Icon>`, or `mono:<Ab>` (a two-letter mark).

export const PLANE = { w: 196, h: 122 };
/** Pixels per board unit. A zone's z is its plate's height in pixels: each terrace is higher and further back. */
export const UNIT = 6;

export const ZONES = [
  { id: 'site', z: 84, tone: 'lamp', rect: [26, 3, 108, 17] },
  { id: 'github', z: 58, tone: 'series-3', rect: [2, 28, 84, 17] },
  { id: 'shipyard', z: 58, tone: 'neutral', rect: [90, 28, 44, 17] },
  { id: 'ai', z: 58, tone: 'series-5', rect: [138, 28, 22, 17] },
  { id: 'cloudflare', z: 22, tone: 'series-2', rect: [2, 51, 156, 44] },
  { id: 'container', z: 40, tone: 'series-2', rect: [24, 72, 100, 19], parent: 'cloudflare' },
  { id: 'sources', z: 0, tone: 'series-1', rect: [2, 103, 124, 17] },
  { id: 'offshore', z: 0, tone: 'neutral', rect: [164, 51, 30, 69], dashed: true },
];

/** Technology layers, in the order of the stack table. */
export const LAYERS = ['frontend', 'styling', 'charts', 'ui', 'fonts', 'hosting', 'api', 'compute', 'database', 'storage', 'scheduling', 'ai', 'collector', 'publishing', 'tests', 'tooling', 'video', 'media'];

/** Every technology the project uses. Names are product names: the same in both languages. */
export const STACK = [
  { id: 'react', name: 'React 19', layer: 'frontend', logo: 'siReact' },
  { id: 'vite', name: 'Vite 8', layer: 'frontend', logo: 'siVite' },
  { id: 'tailwind', name: 'Tailwind CSS 4', layer: 'styling', logo: 'siTailwindcss' },
  { id: 'recharts', name: 'Recharts 3', layer: 'charts', logo: 'mono:Rc' },
  { id: 'lucide', name: 'lucide-react', layer: 'ui', logo: 'siLucide' },
  { id: 'simpleicons', name: 'simple-icons', layer: 'ui', logo: 'siSimpleicons' },
  { id: 'cmdk', name: 'cmdk', layer: 'ui', logo: 'mono:cm' },
  { id: 'floatingui', name: 'Floating UI', layer: 'ui', logo: 'mono:Fu' },
  { id: 'papaparse', name: 'PapaParse', layer: 'ui', logo: 'mono:Pp' },
  { id: 'fontsource', name: 'Fontsource (Inter, Source Serif 4, Noto Serif TC, JetBrains Mono)', layer: 'fonts', logo: 'mono:Fs' },
  { id: 'github', name: 'GitHub', layer: 'hosting', logo: 'siGithub' },
  { id: 'ghactions', name: 'GitHub Actions', layer: 'hosting', logo: 'siGithubactions' },
  { id: 'ghpages', name: 'GitHub Pages', layer: 'hosting', logo: 'lucide:Globe' },
  { id: 'python', name: 'Python', layer: 'api', logo: 'siPython' },
  { id: 'fastapi', name: 'FastAPI', layer: 'api', logo: 'siFastapi' },
  { id: 'uvicorn', name: 'Uvicorn', layer: 'api', logo: 'mono:Uv' },
  { id: 'httpx', name: 'httpx', layer: 'api', logo: 'mono:hx' },
  { id: 'pydantic', name: 'Pydantic', layer: 'api', logo: 'siPydantic' },
  { id: 'workers', name: 'Cloudflare Workers', layer: 'compute', logo: 'siCloudflareworkers' },
  { id: 'durable', name: 'Durable Objects', layer: 'compute', logo: 'lucide:Box' },
  { id: 'containers', name: 'Cloudflare Containers', layer: 'compute', logo: 'lucide:Container' },
  { id: 'd1', name: 'Cloudflare D1', layer: 'database', logo: 'lucide:Database' },
  { id: 'sqlite', name: 'SQLite', layer: 'database', logo: 'siSqlite' },
  { id: 'r2', name: 'Cloudflare R2', layer: 'storage', logo: 'lucide:Archive' },
  { id: 'cron', name: 'Cron Triggers', layer: 'scheduling', logo: 'lucide:AlarmClock' },
  { id: 'hermes', name: 'Hermes CLI', layer: 'ai', logo: 'lucide:Bot' },
  { id: 'openrouter', name: 'OpenRouter', layer: 'ai', logo: 'siOpenrouter' },
  { id: 'sonnet', name: 'Claude Sonnet 5.5', layer: 'ai', logo: 'siClaude' },
  { id: 'haiku', name: 'Claude Haiku 5.5', layer: 'ai', logo: 'siClaude' },
  { id: 'node', name: 'Node.js', layer: 'collector', logo: 'siNodedotjs' },
  { id: 'gitdata', name: 'GitHub Git Data API', layer: 'publishing', logo: 'siGithub' },
  { id: 'nodetest', name: 'node:test', layer: 'tests', logo: 'siNodedotjs' },
  { id: 'pytest', name: 'pytest', layer: 'tests', logo: 'siPytest' },
  { id: 'wrangler', name: 'wrangler 4', layer: 'tooling', logo: 'siCloudflare' },
  { id: 'docker', name: 'Docker', layer: 'tooling', logo: 'siDocker' },
  { id: 'orbstack', name: 'OrbStack', layer: 'tooling', logo: 'mono:Ob' },
  { id: 'eslint', name: 'ESLint', layer: 'tooling', logo: 'siEslint' },
  { id: 'prettier', name: 'Prettier', layer: 'tooling', logo: 'siPrettier' },
  { id: 'typescript', name: 'TypeScript', layer: 'tooling', logo: 'siTypescript' },
  { id: 'remotion', name: 'Remotion 4', layer: 'video', logo: 'mono:Re' },
  { id: 'kokoro', name: 'Kokoro TTS', layer: 'video', logo: 'lucide:AudioLines' },
  { id: 'ffmpeg', name: 'FFmpeg', layer: 'video', logo: 'siFfmpeg' },
  { id: 'did', name: 'D-ID', layer: 'media', logo: 'lucide:ScanFace' },
  { id: 'youtube', name: 'YouTube', layer: 'media', logo: 'siYoutube' },
];

/** The parts on the map, back (site) to front (sources). `stack` lists the technologies each part is built with. */
export const NODES = [
  { id: 'main-site', zone: 'site', at: [52, 13], logo: 'siReact', stack: ['react', 'vite', 'tailwind', 'recharts', 'lucide', 'simpleicons', 'cmdk', 'floatingui', 'papaparse', 'fontsource'] },
  { id: 'control-room', zone: 'site', at: [106, 13], logo: 'lucide:RadioTower', stack: ['react', 'vite', 'tailwind', 'lucide'] },
  { id: 'repo', zone: 'github', at: [14, 38], logo: 'siGithub', stack: ['github', 'gitdata'] },
  { id: 'actions', zone: 'github', at: [42, 38], logo: 'siGithubactions', stack: ['ghactions', 'nodetest'] },
  { id: 'pages', zone: 'github', at: [72, 38], logo: 'lucide:Globe', stack: ['ghpages'] },
  { id: 'tests', zone: 'shipyard', at: [101, 38], logo: 'lucide:FlaskConical', stack: ['nodetest', 'pytest'] },
  { id: 'tooling', zone: 'shipyard', at: [123, 38], logo: 'lucide:Wrench', stack: ['wrangler', 'docker', 'orbstack', 'eslint', 'prettier', 'typescript'] },
  { id: 'models', zone: 'ai', at: [149, 38], logo: 'siClaude', stack: ['openrouter', 'sonnet', 'haiku'] },
  { id: 'cron', zone: 'cloudflare', at: [16, 62], logo: 'lucide:AlarmClock', stack: ['cron'] },
  { id: 'worker', zone: 'cloudflare', at: [44, 62], logo: 'siCloudflareworkers', stack: ['workers'] },
  { id: 'durable', zone: 'cloudflare', at: [72, 62], logo: 'lucide:Box', stack: ['durable'] },
  { id: 'd1', zone: 'cloudflare', at: [100, 62], logo: 'lucide:Database', stack: ['d1', 'sqlite'] },
  { id: 'r2', zone: 'cloudflare', at: [128, 62], logo: 'lucide:Archive', stack: ['r2'] },
  { id: 'api', zone: 'container', at: [40, 84], logo: 'siFastapi', stack: ['python', 'fastapi', 'uvicorn', 'httpx', 'pydantic', 'containers'] },
  { id: 'hermes', zone: 'container', at: [72, 84], logo: 'lucide:Bot', stack: ['hermes'] },
  { id: 'collector', zone: 'container', at: [104, 84], logo: 'siNodedotjs', stack: ['node'] },
  { id: 'sites', zone: 'sources', at: [16, 114], logo: 'siRss', stack: [] },
  { id: 'youtube-api', zone: 'sources', at: [46, 114], logo: 'siYoutube', stack: [] },
  { id: 'stores', zone: 'sources', at: [78, 114], logo: 'lucide:Store', stack: [] },
  { id: 'uploads', zone: 'sources', at: [108, 114], logo: 'lucide:FileUp', stack: [] },
  { id: 'fallback', zone: 'offshore', at: [179, 64], logo: 'lucide:Laptop', stack: [] },
  { id: 'video-prod', zone: 'offshore', at: [179, 87], logo: 'lucide:Clapperboard', stack: ['remotion', 'kokoro', 'ffmpeg'] },
  { id: 'team-videos', zone: 'offshore', at: [179, 110], logo: 'siYoutube', stack: ['did', 'youtube'] },
];

/**
 * Connections. kind sets the line: data (records), request (live calls), publish (snapshot to site), schedule (cron),
 * ai (agents and models), media (video and photos), offline (done on a member's Mac, not live). both: two-way.
 */
export const EDGES = [
  { id: 'sites-collector', from: 'sites', to: 'collector', kind: 'data' },
  { id: 'ytapi-collector', from: 'youtube-api', to: 'collector', kind: 'data' },
  { id: 'stores-collector', from: 'stores', to: 'collector', kind: 'data' },
  { id: 'uploads-room', from: 'uploads', to: 'control-room', kind: 'data' },
  { id: 'collector-d1', from: 'collector', to: 'd1', kind: 'data' },
  { id: 'cron-worker', from: 'cron', to: 'worker', kind: 'schedule' },
  { id: 'room-worker', from: 'control-room', to: 'worker', kind: 'request', both: true },
  { id: 'worker-durable', from: 'worker', to: 'durable', kind: 'request' },
  { id: 'durable-api', from: 'durable', to: 'api', kind: 'request' },
  { id: 'api-collector', from: 'api', to: 'collector', kind: 'request' },
  { id: 'api-d1', from: 'api', to: 'd1', kind: 'data', both: true },
  { id: 'api-hermes', from: 'api', to: 'hermes', kind: 'ai' },
  { id: 'hermes-models', from: 'hermes', to: 'models', kind: 'ai', both: true },
  { id: 'api-repo', from: 'api', to: 'repo', kind: 'publish' },
  { id: 'repo-actions', from: 'repo', to: 'actions', kind: 'publish' },
  { id: 'actions-pages', from: 'actions', to: 'pages', kind: 'publish' },
  { id: 'pages-main', from: 'pages', to: 'main-site', kind: 'publish' },
  { id: 'pages-room', from: 'pages', to: 'control-room', kind: 'publish' },
  { id: 'r2-main', from: 'r2', to: 'main-site', kind: 'media' },
  { id: 'teamvideos-main', from: 'team-videos', to: 'main-site', kind: 'media' },
  { id: 'video-r2', from: 'video-prod', to: 'r2', kind: 'offline' },
  { id: 'fallback-room', from: 'fallback', to: 'control-room', kind: 'offline' },
  { id: 'tests-repo', from: 'tests', to: 'repo', kind: 'offline' },
  { id: 'tooling-worker', from: 'tooling', to: 'worker', kind: 'offline' },
];

export const EDGE_KINDS = ['data', 'request', 'publish', 'schedule', 'ai', 'media', 'offline'];

/** "Follow the data": each journey is an ordered list of connections; its text is one sentence per step. */
export const JOURNEYS = [
  { id: 'approval', steps: ['room-worker', 'worker-durable', 'durable-api', 'api-d1', 'api-repo', 'repo-actions', 'actions-pages', 'pages-main'] },
  { id: 'monday', steps: ['cron-worker', 'worker-durable', 'durable-api', 'api-collector', 'sites-collector', 'collector-d1', 'room-worker'] },
  { id: 'agents', steps: ['room-worker', 'worker-durable', 'durable-api', 'api-hermes', 'hermes-models', 'api-d1', 'room-worker'] },
  { id: 'visit', steps: ['pages-main', 'r2-main', 'teamvideos-main'] },
  { id: 'explainer', steps: ['video-r2', 'r2-main'] },
];

export const nodeById = new Map(NODES.map((n) => [n.id, n]));
export const zoneById = new Map(ZONES.map((z) => [z.id, z]));
export const edgeById = new Map(EDGES.map((e) => [e.id, e]));
export const stackById = new Map(STACK.map((s) => [s.id, s]));

/** The connections of a part: what it receives (in) and sends (out). Two-way connections count as both. */
export function connectionsOf(id) {
  const ins = []; const outs = [];
  for (const e of EDGES) {
    if (e.to === id) { ins.push({ edge: e, other: e.from }); if (e.both) outs.push({ edge: e, other: e.from }); }
    if (e.from === id) { outs.push({ edge: e, other: e.to }); if (e.both) ins.push({ edge: e, other: e.to }); }
  }
  return { ins, outs };
}

/** The parts built with a technology. */
export const usedIn = (stackId) => NODES.filter((n) => n.stack.includes(stackId)).map((n) => n.id);

/** The journeys that pass through a part. */
export const journeysThrough = (id) => JOURNEYS.filter((j) => j.steps.some((s) => { const e = edgeById.get(s); return e.from === id || e.to === id; })).map((j) => j.id);

/** The zone a part belongs to at the top level (a part in the container is in Cloudflare). */
export const topZoneOf = (id) => { const z = zoneById.get(nodeById.get(id)?.zone); return z?.parent ?? z?.id; };

/** Where a part stands, in pixels: on its plate. */
export const anchorOf = (id) => { const n = nodeById.get(id); return [n.at[0] * UNIT, n.at[1] * UNIT, zoneById.get(n.zone).z]; };

/**
 * A connection drawn as an arc in 3D: it leaves one part, rises over the cards and lands on the other. Returned as
 * straight pieces, each a start point, a length, a turn (az, around the vertical) and a climb (el), in pixels and degrees,
 * so each piece is one CSS-transformed strip.
 */
export function arcSegments(a, b, pieces = 8) {
  const flat = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const lift = Math.min(90, 24 + flat * 0.12);
  const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t + lift * 4 * t * (1 - t)];
  const out = [];
  for (let i = 0; i < pieces; i += 1) {
    const p = at(i / pieces); const q = at((i + 1) / pieces);
    const dx = q[0] - p[0]; const dy = q[1] - p[1]; const dz = q[2] - p[2];
    const h = Math.hypot(dx, dy);
    out.push({ x: p[0], y: p[1], z: p[2], len: Math.hypot(h, dz), az: (Math.atan2(dy, dx) * 180) / Math.PI, el: (Math.atan2(dz, h) * 180) / Math.PI });
  }
  return out;
}
