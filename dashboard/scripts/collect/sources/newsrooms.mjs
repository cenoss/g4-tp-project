// Platform newsrooms (PRD §2.4 row 1): first-hand, so the platform is the actor and the tier is 2 (company statement).
// Feeds are public RSS. A post must be about Taiwan (or come from a Taiwan edition) and match a query topic.
import { blocks, field, stripTags, taipeiDate } from '../xml.mjs';

export const SOURCES = [
  { id: 'google-blog', name: 'Google Blog', fixedActor: 'Google', requireTaiwan: true, feeds: ['https://blog.google/rss/'] },
  { id: 'google-blog-tw', name: 'Google Blog (Taiwan)', fixedActor: 'Google', requireTaiwan: false, feeds: ['https://blog.google/intl/zh-tw/rss/'] },
  { id: 'google-search-central', name: 'Google Search Central Blog', fixedActor: 'Google', requireTaiwan: true, feeds: ['https://developers.google.com/search/blog/feed.xml'] },
  { id: 'meta-newsroom', name: 'Meta Newsroom', fixedActor: 'Meta', requireTaiwan: true, feeds: ['https://about.fb.com/news/feed/'] },
  { id: 'youtube-blog', name: 'YouTube Official Blog', fixedActor: 'YouTube', requireTaiwan: true, feeds: ['https://blog.youtube/rss/'] },
].map((s) => ({ ...s, kind: 'newsroom', tierFor: () => 2 }));

/** Items of one source: { url, title, excerpt, date }. Feeds list recent posts only; older ones are not reachable here. */
export async function read(source, ctx) {
  const items = [];
  for (const feed of source.feeds) {
    const xml = await ctx.get(feed);
    if (!xml) continue;
    for (const b of blocks(xml, 'item')) {
      items.push({
        url: field(b, 'link'),
        title: stripTags(field(b, 'title') ?? ''),
        excerpt: stripTags(field(b, 'description') ?? '').slice(0, 600),
        date: taipeiDate(field(b, 'pubDate')),
      });
    }
  }
  return items;
}
