// Platform newsrooms (PRD §2.4 row 1): first-hand, so the platform is the actor and the tier is 2 (company statement).
// A post is kept when it is about a query topic or a global subject (see GLOBAL_TOPICS in config.mjs) and applies
// worldwide or names Taiwan or Asia. A plain feed lists only the latest posts, so older ones are read by the way each blog allows:
//   paged:  the feed's own page 2, 3, … (`?paged=N`, Meta's WordPress), until a page holds a post before the window
//   index:  the blog's index page lists every post by month; posts missing from the feed are opened for their date (Search Central)
//   sitemap: the sitemap lists post URLs; posts missing from the feed are opened for title and date (YouTube Blog)
// Several category feeds of one blog are read together; a post that appears in more than one is kept once.
import { blocks, decode, field, stripTags, taipeiDate } from '../xml.mjs';

const G = 'https://blog.google';
export const SOURCES = [
  {
    id: 'google-blog', name: 'Google Blog', fixedActor: 'Google',
    // The main feed and the category feeds that carry news, search and AI posts. The News feed reaches back to 2023.
    feeds: [`${G}/rss/`, `${G}/products/search/rss/`, `${G}/products-and-platforms/products/news/rss/`, `${G}/technology/ai/rss/`, `${G}/company-news/rss/`, `${G}/outreach-initiatives/rss/`],
  },
  {
    id: 'google-blog-tw', name: 'Google Blog (Taiwan)', fixedActor: 'Google',
    feeds: [`${G}/intl/zh-tw/rss/`, `${G}/intl/zh-tw/products/explore-get-answers/rss/`, `${G}/intl/zh-tw/company-news/outreach-initiatives/rss/`],
  },
  { id: 'google-search-central', name: 'Google Search Central Blog', fixedActor: 'Google', feeds: ['https://developers.google.com/search/blog/feed.xml'], index: 'https://developers.google.com/search/blog?hl=en' },
  { id: 'meta-newsroom', name: 'Meta Newsroom', fixedActor: 'Meta', feeds: ['https://about.fb.com/news/feed/'], paged: true },
  { id: 'youtube-blog', name: 'YouTube Official Blog', fixedActor: 'YouTube', feeds: ['https://blog.youtube/rss/'], sitemap: 'https://blog.youtube/en-us/sitemap.xml' },
].map((s) => ({ ...s, kind: 'newsroom', tierFor: () => 2 }));

const MAX_PAGES = 40;
const addDays = (iso, n) => new Date(Date.parse(iso) + n * 864e5).toISOString().slice(0, 10);
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

const parseFeed = (xml) => blocks(xml, 'item').map((b) => ({
  url: field(b, 'link'),
  title: stripTags(field(b, 'title') ?? ''),
  excerpt: stripTags(field(b, 'description') ?? '').slice(0, 600),
  date: taipeiDate(field(b, 'pubDate')),
}));

const meta = (html, name) => {
  const m = html.match(new RegExp(`<meta[^>]+(?:property|name)="${name}"[^>]+content="([^"]*)"`, 'i'));
  return m ? decode(m[1]).trim() : null;
};

/** Items of one source: { url, title, excerpt, date }. Reach back before the window is read where the blog allows it. */
export async function read(source, ctx) {
  const items = [];
  const seen = new Set();
  const add = (it) => { if (!it.url || seen.has(it.url)) return false; seen.add(it.url); items.push(it); return true; };
  const from = ctx.window.from;

  for (const feed of source.feeds) {
    const xml = await ctx.get(feed);
    if (!xml) continue;
    parseFeed(xml).forEach(add);
    if (source.paged) {
      for (let page = 2; page <= MAX_PAGES; page++) {
        const older = await ctx.get(`${feed}?paged=${page}`);
        const rows = older ? parseFeed(older) : [];
        const fresh = rows.filter(add);
        if (!fresh.length) break; // past the last page
        if (rows.some((r) => r.date && r.date < from)) break; // this page reaches before the window
      }
    }
  }

  // Search Central: the index page lists posts by month; open those the feed did not give, from the month before the window on.
  if (source.index) {
    const html = await ctx.get(source.index);
    const firstMonth = addDays(from, -31).slice(0, 7);
    for (const m of html?.matchAll(/<a href="(\/search\/blog\/(\d{4})\/(\d{2})\/[^"?]+)"[\s\S]*?<span class="devsite-nav-text" tooltip>([^<]+)<\/span>/g) ?? []) {
      const [, path, y, mo, title] = m;
      if (`${y}-${mo}` < firstMonth) continue;
      const url = `https://developers.google.com${path}`;
      if (seen.has(url)) continue;
      const page = await ctx.get(`${url}?hl=en`);
      const d = page?.match(/class="gargardate">\s*[A-Za-z]+,\s*([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})/);
      const month = d ? MONTHS.indexOf(d[1].toLowerCase()) + 1 : 0;
      if (!month) { ctx.log('no_date', `${url}: no publication date on the page; skipped`); continue; }
      add({ url, title: decode(title).trim(), excerpt: meta(page, 'description') ?? '', date: `${d[3]}-${String(month).padStart(2, '0')}-${d[2].padStart(2, '0')}` });
    }
  }

  // YouTube Blog: the sitemap lists post URLs with a modified date, so posts modified since a month before the window are opened.
  if (source.sitemap) {
    const xml = await ctx.get(source.sitemap);
    const since = addDays(from, -31);
    for (const b of xml ? blocks(xml, 'url') : []) {
      const url = field(b, 'loc');
      const lastmod = taipeiDate(field(b, 'lastmod'));
      const path = url ? new URL(url).pathname.split('/').filter(Boolean) : [];
      if (!url || seen.has(url) || path.length < 2 || path[0] === 'topic-hub' || (lastmod && lastmod < since)) continue;
      const page = await ctx.get(url);
      const published = page && meta(page, 'published_time');
      if (!published) continue;
      add({ url, title: meta(page, 'og:title') ?? '', excerpt: meta(page, 'og:description') ?? '', date: taipeiDate(published) });
    }
  }
  return items;
}
