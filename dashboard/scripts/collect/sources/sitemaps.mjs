// Outlet sites read through their news sitemaps (title and publication date in one file, so no article is opened).
// PRD §2.5 rule 2: sitemaps are filtered by publication date. A news sitemap lists only recent stories, so the
// earliest date seen is reported with each run: the window is not assumed to be covered.
import { blocks, field, taipeiDate } from '../xml.mjs';

const own = (outlet) => (actor) => (actor === outlet ? 2 : 3); // an outlet's report of its own move is a company statement

export const SOURCES = [
  // ETtoday's news sitemap stopped in July, so its dated day lists (news-list-YYYY-MM-DD-0.htm) are read instead.
  { id: 'ettoday', name: 'ETtoday news site', outlet: 'ETtoday', dayLists: 'https://www.ettoday.net/news/news-list-{date}-0.htm' },
  { id: 'ettoday-house', name: 'ETtoday House', outlet: 'ETtoday', sitemaps: ['https://house.ettoday.net/news-sitemap.xml'] },
  { id: 'ettoday-pets', name: 'ETtoday Pets', outlet: 'ETtoday', sitemaps: ['https://pets.ettoday.net/news-sitemap.xml'] },
  { id: 'nownews', name: 'NOWnews news site', outlet: 'NOWnews', sitemaps: ['https://www.nownews.com/newsSitemap-daily.xml'] },
  { id: 'tvbs', name: 'TVBS news site', outlet: 'TVBS', sitemaps: ['https://news.tvbs.com.tw/sitemap/news-sitemap'] },
  { id: 'setn', name: 'SETN news site', outlet: 'SETN', sitemaps: ['https://www.setn.com/sitemapGoogleNews.xml'] },
].map((s) => ({ ...s, kind: 'sitemap', tierFor: own(s.outlet) }));

const eachDay = (from, to) => {
  const days = [];
  for (let d = from; d <= to; d = new Date(Date.parse(d) + 864e5).toISOString().slice(0, 10)) days.push(d);
  return days;
};

// <h3><span class="date">2026/11/15 23:57</span>…<a href="URL">title</a></h3>
const DAY_ITEM = /<h3><span class="date">(\d{4})\/(\d{2})\/(\d{2}) [\d:]+<\/span>[\s\S]*?<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a><\/h3>/g;

async function readDayLists(source, ctx) {
  const items = [];
  for (const day of eachDay(ctx.window.from, ctx.window.to)) {
    const html = await ctx.get(source.dayLists.replace('{date}', day));
    if (!html) continue;
    for (const m of html.matchAll(DAY_ITEM)) {
      items.push({ url: m[4], title: m[5].replace(/<[^>]+>/g, '').trim(), date: `${m[1]}-${m[2]}-${m[3]}` });
    }
  }
  return items;
}

export async function read(source, ctx) {
  if (source.dayLists) return readDayLists(source, ctx);
  const items = [];
  for (const url of source.sitemaps ?? []) {
    const xml = await ctx.get(url);
    if (!xml) continue;
    for (const b of blocks(xml, 'url')) {
      items.push({
        url: field(b, 'loc'),
        title: field(b, 'news:title') ?? '',
        date: taipeiDate(field(b, 'news:publication_date')),
      });
    }
  }
  return items;
}
