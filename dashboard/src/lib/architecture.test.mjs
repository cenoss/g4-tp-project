import test from 'node:test';
import assert from 'node:assert/strict';
import * as si from 'simple-icons';
import { EDGES, anchorOf, arcSegments, EDGE_KINDS, JOURNEYS, LAYERS, NODES, PLANE, STACK, ZONES, connectionsOf, edgeById, nodeById, stackById, usedIn, zoneById } from './architecture.js';
import { ARCH_TEXT } from './architectureText.js';

// The stack table of the PRD (§4.2) and docs/redesign/architecture/00-facts.md: the map must show every row.
const EXPECTED_STACK = [
  'React 19', 'Vite 8', 'Tailwind CSS 4', 'Recharts 3', 'lucide-react', 'simple-icons', 'cmdk', 'Floating UI', 'PapaParse',
  'Fontsource (Inter, Source Serif 4, Noto Serif TC, JetBrains Mono)', 'GitHub', 'GitHub Actions', 'GitHub Pages',
  'Python', 'FastAPI', 'Uvicorn', 'httpx', 'Pydantic', 'Cloudflare Workers', 'Durable Objects', 'Cloudflare Containers',
  'Cloudflare D1', 'SQLite', 'Cloudflare R2', 'Cron Triggers', 'Hermes CLI', 'OpenRouter', 'Claude Sonnet 5.5', 'Claude Haiku 5.5',
  'Node.js', 'GitHub Git Data API', 'node:test', 'pytest', 'wrangler 4', 'Docker', 'OrbStack', 'ESLint', 'Prettier', 'TypeScript',
  'Remotion 4', 'Kokoro TTS', 'FFmpeg', 'D-ID', 'YouTube',
];

const unique = (xs) => new Set(xs).size === xs.length;

test('Architecture model: ids are unique and every reference resolves', () => {
  for (const list of [ZONES, NODES, EDGES, STACK, JOURNEYS]) assert.ok(unique(list.map((x) => x.id)));
  for (const z of ZONES) if (z.parent) assert.ok(zoneById.has(z.parent), z.id);
  for (const n of NODES) {
    assert.ok(zoneById.has(n.zone), n.id);
    for (const s of n.stack) assert.ok(stackById.has(s), `${n.id}: ${s}`);
  }
  for (const e of EDGES) {
    assert.ok(nodeById.has(e.from) && nodeById.has(e.to), e.id);
    assert.ok(EDGE_KINDS.includes(e.kind), e.id);
  }
  for (const j of JOURNEYS) for (const s of j.steps) assert.ok(edgeById.has(s), `${j.id}: ${s}`);
  for (const s of STACK) assert.ok(LAYERS.includes(s.layer), s.id);
});

test('Architecture model: every technology of the stack table is on the map, each used by a part', () => {
  assert.deepEqual(new Set(STACK.map((s) => s.name)), new Set(EXPECTED_STACK));
  for (const s of STACK) assert.ok(usedIn(s.id).length > 0, `${s.name} is used by no part`);
});

test('Architecture model: every part sits inside its zone and the zones inside the board, with room between parts', () => {
  const inside = ([x, y], [zx, zy, zw, zh]) => x > zx && x < zx + zw && y > zy && y < zy + zh;
  for (const z of ZONES) {
    const [x, y, w, h] = z.rect;
    assert.ok(x >= 0 && y >= 0 && x + w <= PLANE.w && y + h <= PLANE.h, z.id);
  }
  for (const n of NODES) assert.ok(inside(n.at, zoneById.get(n.zone).rect), n.id);
  for (const a of NODES) for (const b of NODES) {
    if (a.id < b.id) assert.ok(Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) >= 12, `${a.id} and ${b.id} overlap`);
  }
});

test('Architecture model: every part has a connection, and two-way connections count both ways', () => {
  for (const n of NODES) {
    const { ins, outs } = connectionsOf(n.id);
    assert.ok(ins.length + outs.length > 0, `${n.id} is not connected`);
  }
  const d1 = connectionsOf('d1');
  assert.ok(d1.ins.some((c) => c.other === 'api') && d1.outs.some((c) => c.other === 'api'));
});

test('Architecture text: every zone, part, connection, kind, layer and journey step has English and Chinese text', () => {
  for (const lang of ['en', 'zh']) {
    const T = ARCH_TEXT[lang];
    assert.deepEqual(Object.keys(T).sort(), Object.keys(ARCH_TEXT.en).sort(), `${lang}: same keys as en`);
    for (const z of ZONES) assert.ok(T.zones[z.id]?.name && T.zones[z.id]?.desc, `${lang} zone ${z.id}`);
    for (const n of NODES) assert.ok(T.nodes[n.id]?.name && T.nodes[n.id]?.role && T.nodes[n.id]?.facts, `${lang} node ${n.id}`);
    for (const e of EDGES) assert.ok(T.edges[e.id], `${lang} edge ${e.id}`);
    for (const k of EDGE_KINDS) assert.ok(T.kinds[k], `${lang} kind ${k}`);
    for (const l of LAYERS) assert.ok(T.layers[l], `${lang} layer ${l}`);
    for (const j of JOURNEYS) {
      assert.ok(T.journeys[j.id]?.name, `${lang} journey ${j.id}`);
      assert.equal(T.journeys[j.id].steps.length, j.steps.length, `${lang} journey ${j.id}: one sentence per step`);
    }
  }
});

test('Architecture logos: every simple-icons mark named in the model exists', () => {
  const names = [...NODES, ...STACK].map((x) => x.logo).filter((l) => l.startsWith('si'));
  for (const l of names) assert.ok(si[l], l);
});

test('Architecture geometry: terraces rise toward the back, and each arc starts on one part and lands on the other', () => {
  const z = (id) => zoneById.get(id).z;
  assert.ok(z('sources') < z('cloudflare') && z('cloudflare') < z('container') && z('container') < z('github') && z('github') < z('site'));
  for (const e of EDGES) {
    const a = anchorOf(e.from); const b = anchorOf(e.to);
    const segs = arcSegments(a, b);
    assert.deepEqual([segs[0].x, segs[0].y, segs[0].z], a, e.id);
    const last = segs.at(-1); const r = (d) => (d * Math.PI) / 180;
    const end = [last.x + last.len * Math.cos(r(last.el)) * Math.cos(r(last.az)), last.y + last.len * Math.cos(r(last.el)) * Math.sin(r(last.az)), last.z + last.len * Math.sin(r(last.el))];
    end.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-6, `${e.id} lands on ${e.to}`));
    assert.ok(Math.max(...segs.map((s) => s.z)) > Math.max(a[2], b[2]), `${e.id} rises over the cards`);
  }
});
