// LINE TODAY pages (PRD §2.4 row 2): the page data of LINE TODAY's tabs lists each story with its publisher,
// time and link. LINE's own newsroom cannot be read, so LINE's moves come from here (PRD §2.2).
import { taipeiDate } from '../xml.mjs';

export const SOURCES = [{
  id: 'line-today', name: 'LINE TODAY pages', kind: 'line',
  pages: ['https://today.line.me/tw/v2/tab'],
  // A story that LINE TODAY itself publishes is a company statement; others are reports of a move.
  tierFor: (actor, item) => (actor === 'LINE' && item.publisher === 'LINE TODAY' ? 2 : 3),
}];

function* walk(node) {
  if (Array.isArray(node)) for (const n of node) yield* walk(n);
  else if (node && typeof node === 'object') {
    yield node;
    for (const v of Object.values(node)) yield* walk(v);
  }
}

export async function read(source, ctx) {
  const items = [];
  for (const page of source.pages) {
    const html = await ctx.get(page);
    if (!html) continue;
    const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
    if (!m) { ctx.log('parse', `${page}: page data not found`); continue; }
    let data;
    try { data = JSON.parse(m[1]); } catch { ctx.log('parse', `${page}: page data is not valid JSON`); continue; }
    for (const o of walk(data)) {
      if (typeof o.title === 'string' && o.publishTimeUnix && o.url?.url) {
        items.push({ url: o.url.url, title: o.title, excerpt: o.shortDescription ?? '', date: taipeiDate(Number(o.publishTimeUnix)), publisher: o.publisher });
      }
    }
  }
  return items;
}
