// YouTube Data API v3 (PRD §2.4): subscribers, views and videos for each outlet's channel. These are
// current totals only: the series starts on the day of the run and history is never rebuilt.
// Channels are found by handle; a result whose title does not match `titleLike` is dropped, never guessed.
// The handles below are to be confirmed by a team member the first time the key is in place (see the log).
export const CHANNELS = [
  { subject: 'ETtoday', handle: '@ettoday', titleLike: /ettoday|東森/i },
  { subject: 'NOWnews', handle: '@nownewscom', titleLike: /nownews|今日新聞/i },
  { subject: 'TVBS', handle: '@TVBSNEWS01', titleLike: /tvbs/i },
  { subject: 'SETN', handle: '@setn', titleLike: /setn|三立/i },
];
const METRICS = [['subscriberCount', 'youtube_subscribers'], ['viewCount', 'youtube_views'], ['videoCount', 'youtube_videos']];

/** Figure rows for today. `ctx.get(url, { api: true })` reads the API; the key is read here and never logged. */
export async function readFigures(ctx, today) {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) { ctx.log('missing_key', 'YOUTUBE_API_KEY is not set in dashboard/.env: no YouTube figures this run'); return []; }
  const rows = [];
  for (const ch of CHANNELS) {
    const url = `https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&forHandle=${encodeURIComponent(ch.handle)}&key=${key}`;
    const text = await ctx.get(url, { api: true });
    if (!text) continue;
    const item = JSON.parse(text).items?.[0];
    if (!item) { ctx.log('not_found', `${ch.subject}: no channel for ${ch.handle}; confirm the handle`); continue; }
    if (!ch.titleLike.test(item.snippet?.title ?? '')) { ctx.log('title_mismatch', `${ch.subject}: ${ch.handle} is "${item.snippet?.title}"; not used`); continue; }
    ctx.log('channel_found', `${ch.subject}: ${ch.handle} = "${item.snippet.title}" (${item.id}); confirm at review`, 'used', 'Flagged at H2');
    for (const [field, metric] of METRICS) {
      if (field === 'subscriberCount' && item.statistics?.hiddenSubscriberCount) { ctx.log('hidden', `${ch.subject}: subscriber count is hidden`); continue; }
      const raw = item.statistics?.[field];
      if (raw == null) continue;
      rows.push({
        subject: ch.subject, metric, detail: '', period: today, value: Number(raw), unit: 'count',
        source_name: 'YouTube Data API v3', source_url: `https://www.youtube.com/channel/${item.id}`, source_tier: 1,
      });
    }
  }
  return rows;
}
