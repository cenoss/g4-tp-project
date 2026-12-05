// YouTube Data API v3 (PRD §2.4).
// 1. Current totals (subscribers, views): the series starts on the day of the run; history is never rebuilt.
// 2. Uploads per month in the run window, from each channel's uploads playlist: youtube_videos, period YYYY-MM,
//    detail "all" or "shorts" (a video of 3 minutes or less). These are counts of videos still public today.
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
const SHORT_SECONDS = 180;
const API = 'https://www.googleapis.com/youtube/v3';

/** Filled while a run reads the API: one entry per channel for the coverage table, and the units used. */
export const report = { quota_units: 0, quota_stopped: false, channels: [] };

export const taipeiMonth = (iso) => new Date(Date.parse(iso) + 8 * 3600e3).toISOString().slice(0, 7);
export const taipeiDay = (iso) => new Date(Date.parse(iso) + 8 * 3600e3).toISOString().slice(0, 10);

/** PT1H2M3S → seconds. */
export function isoSeconds(d) {
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(d ?? '');
  if (!m) return null;
  return (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0);
}

/** Every month from..to, as YYYY-MM. */
export function monthsOf(from, to) {
  const out = [];
  for (let y = +from.slice(0, 4), m = +from.slice(5, 7); `${y}-${String(m).padStart(2, '0')}` <= to.slice(0, 7); m === 12 ? (y++, m = 1) : m++) out.push(`${y}-${String(m).padStart(2, '0')}`);
  return out;
}

/** A month only partly inside the window says so in its source name, so a short count is not read as a quiet month. */
function partialNote(month, from, to) {
  const last = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 0)).toISOString().slice(0, 10);
  const start = from > `${month}-01` && from.startsWith(month) ? from : null;
  const end = to < last && to.startsWith(month) ? to : null;
  return start || end ? `, ${start ?? month + '-01'} to ${end ?? last}` : '';
}

export async function readFigures(ctx, today) {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) { ctx.log('missing_key', 'YOUTUBE_API_KEY is not set in dashboard/.env: no YouTube figures this run'); return []; }
  const from = ctx.window?.from, to = ctx.window?.to ?? today;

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
    const entry = { subject: ch.subject, handle: ch.handle, channel_id: null, title: null, subscribers: null, uploads_read: 0, reach: null, status: '' };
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

    // Uploads playlist, newest first, until it passes the start of the window.
    const playlist = item.contentDetails?.relatedPlaylists?.uploads;
    if (!playlist || !from) { entry.status = 'totals only'; continue; }
    const ids = [];
    let page, complete = false;
    do {
      const data = await call('playlistItems', { part: 'contentDetails', playlistId: playlist, maxResults: 50, ...(page ? { pageToken: page } : {}) });
      if (!data) break;
      for (const v of data.items ?? []) {
        const day = taipeiDay(v.contentDetails?.videoPublishedAt ?? v.contentDetails?.publishedAt ?? '');
        entry.reach = !entry.reach || day < entry.reach ? day : entry.reach;
        if (day < from) { complete = true; continue; }
        if (day <= to) ids.push({ id: v.contentDetails.videoId, month: day.slice(0, 7) });
      }
      page = complete ? null : data.nextPageToken;
      if (!data.nextPageToken) complete = true; // the playlist ended inside the window
    } while (page);
    if (!complete) { entry.status = report.quota_stopped ? 'quota stop mid-channel: counts not written' : 'incomplete: counts not written'; continue; }

    // Durations, 50 videos per call.
    const seconds = new Map();
    for (let i = 0; i < ids.length; i += 50) {
      const data = await call('videos', { part: 'contentDetails', id: ids.slice(i, i + 50).map((v) => v.id).join(',') });
      if (!data) { entry.status = 'quota stop or error while reading durations: counts not written'; break; }
      for (const v of data.items ?? []) seconds.set(v.id, isoSeconds(v.contentDetails?.duration));
    }
    if (entry.status) continue;
    entry.uploads_read = ids.length;
    entry.status = 'ok';

    const uploads = `https://www.youtube.com/playlist?list=${playlist}`;
    for (const month of monthsOf(from, to)) {
      const inMonth = ids.filter((v) => v.month === month && seconds.has(v.id));
      const shorts = inMonth.filter((v) => seconds.get(v.id) != null && seconds.get(v.id) <= SHORT_SECONDS).length;
      const partial = partialNote(month, from, to);
      const base = { subject: ch.subject, metric: 'youtube_videos', period: month, unit: 'count', source_name: `YouTube Data API v3, uploads playlist${partial}`, source_url: uploads, source_tier: 1 };
      rows.push({ ...base, detail: 'all', value: inMonth.length }, { ...base, detail: 'shorts', value: shorts });
    }
  }
  return rows;
}
