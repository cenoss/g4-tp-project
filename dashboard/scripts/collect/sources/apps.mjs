// Google Play and App Store app pages (PRD §2.4): the rating each page states today. Current values only: the
// series starts on the day of the run. Ids are the stores' own; an outlet without one is skipped and logged.
export const APPS = [
  { subject: 'ETtoday', appStore: '503783839', googlePlay: 'net.ettoday.phone' },
  { subject: 'NOWnews', appStore: '388356807', googlePlay: null },
  { subject: 'TVBS', appStore: '1098078285', googlePlay: 'com.tvbs.news' },
  { subject: 'SETN', appStore: '888252566', googlePlay: null },
];

// Both stores publish the rating as schema.org AggregateRating in the page.
function aggregateRating(html) {
  for (const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
    try {
      const walk = (n) => (Array.isArray(n) ? n.map(walk).find(Boolean) : n && typeof n === 'object' ? (n.aggregateRating ?? Object.values(n).map(walk).find(Boolean)) : null);
      const r = walk(JSON.parse(m[1]));
      if (r?.ratingValue != null) return Number(r.ratingValue);
    } catch { /* not JSON: try the next block */ }
  }
  const m = html.match(/"aggregateRating":\{[^}]*"ratingValue":"?([0-9.]+)/);
  return m ? Number(m[1]) : null;
}

export async function readFigures(ctx, today) {
  const rows = [];
  for (const app of APPS) {
    for (const [store, detail, url] of [
      ['appStore', 'app_store', app.appStore && `https://apps.apple.com/tw/app/id${app.appStore}`],
      ['googlePlay', 'google_play', app.googlePlay && `https://play.google.com/store/apps/details?id=${app.googlePlay}&hl=zh_TW&gl=TW`],
    ]) {
      if (!url) { ctx.log('no_app_id', `${app.subject}: no ${store} id configured`); continue; }
      const html = await ctx.get(url);
      if (!html) continue;
      const value = aggregateRating(html);
      if (value == null) { ctx.log('parse', `${app.subject} ${store}: the page states no rating`); continue; }
      rows.push({
        subject: app.subject, metric: 'app_rating', detail, period: today, value, unit: 'rating',
        source_name: store === 'appStore' ? 'App Store' : 'Google Play', source_url: url, source_tier: 2,
      });
    }
  }
  return rows;
}
