// YouTube Data API v3 (PRD §2.4).
// Current totals only (subscribers, views): the series starts on the day of the run; history is never rebuilt.
// Uploads per month are no longer collected (the YouTube output chart was removed).
// Channels are found by handle; a result whose title does not match `titleLike` is dropped, never guessed.
// Quota is counted per call and the run stops at QUOTA_STOP units (the daily default is 10,000).
export const CHANNELS = [
  { subject: 'ETtoday', handle: '@ettoday', titleLike: /ettoday|東森/i },
  { subject: 'NOWnews', handle: '@nownewscom', titleLike: /nownews|今日新聞/i },
  { subject: 'TVBS', handle: '@TVBSNEWS01', titleLike: /tvbs/i },
  { subject: 'SETN', handle: '@setn', titleLike: /setn|三立/i },
];
const TOTALS = [['subscriberCount', 'youtube_subscribers'], ['viewCount', 'youtube_views']];
export const QUOTA_STOP = 8000;
const API = 'https://www.googleapis.com/youtube/v3';

/** Filled while a run reads the API: one entry per channel for the coverage table, and the units used. */
export const report = { quota_units: 0, quota_stopped: false, channels: [] };

export async function readFigures(ctx, today) {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) { ctx.log('missing_key', 'YOUTUBE_API_KEY is not set in dashboard/.env: no YouTube figures this run'); return []; }

  // One counted call. Returns parsed JSON, or null when the quota stop is reached or the call fails.
  const call = async (path, params, cost = 1) => {
    if (report.quota_units + cost > QUOTA_STOP) {
      if (!report.quota_stopped) ctx.log('quota_stop', `stopped at ${report.quota_units} of ${QUOTA_STOP} quota units; later calls were not made`);
      report.quota_stopped = true;
      return null;
    }
    report.quota_units += cost;
    const text = await ctx.get(`${API}/${path}?${new URLSearchParams({ ...params, key })}`, { api: true });
    return text ? JSON.parse(text) : null;
  };

  const rows = [];
  for (const ch of CHANNELS) {
    const entry = { subject: ch.subject, handle: ch.handle, channel_id: null, title: null, subscribers: null, status: '' };
    report.channels.push(entry);
    const found = await call('channels', { part: 'snippet,statistics,contentDetails', forHandle: ch.handle });
    const item = found?.items?.[0];
    if (!item) { entry.status = report.quota_stopped ? 'quota stop' : 'no channel'; ctx.log('not_found', `${ch.subject}: no channel for ${ch.handle}; confirm the handle`); continue; }
    entry.channel_id = item.id; entry.title = item.snippet?.title ?? null;
    entry.subscribers = item.statistics?.hiddenSubscriberCount ? 'hidden' : Number(item.statistics?.subscriberCount ?? NaN);
    if (!ch.titleLike.test(entry.title ?? '')) { entry.status = 'title mismatch, not used'; ctx.log('title_mismatch', `${ch.subject}: ${ch.handle} is "${entry.title}"; not used`); continue; }
    ctx.log('channel_found', `${ch.subject}: ${ch.handle} = "${entry.title}" (${item.id}); confirm at review`, 'used', 'Flagged at H2');
    const channelUrl = `https://www.youtube.com/channel/${item.id}`;
    for (const [field, metric] of TOTALS) {
      if (field === 'subscriberCount' && item.statistics?.hiddenSubscriberCount) { ctx.log('hidden', `${ch.subject}: subscriber count is hidden`); continue; }
      const raw = item.statistics?.[field];
      if (raw == null) continue;
      rows.push({ subject: ch.subject, metric, detail: '', period: today, value: Number(raw), unit: 'count', source_name: 'YouTube Data API v3', source_url: channelUrl, source_tier: 1 });
    }

    entry.status = 'ok';
  }
  return rows;
}
