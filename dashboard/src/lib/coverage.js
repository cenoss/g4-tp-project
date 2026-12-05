// What the loaded data covers, shown on every page. The manifest carries it (`coverage`); until a release
// says otherwise, this release's window applies. Dates are YYYY-MM-DD.
export const DEFAULT_COVERAGE = {
  events_from: '2026-09-01', events_to: '2026-12-05',
  pending_from: '2025-01-01', pending_to: '2026-08-31', // empty (null) once every batch is loaded
};

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const parts = (iso) => { const [y, m, d] = iso.split('-').map(Number); return { y, m, d }; };

const SOURCE_NAME = {
  'google-blog': 'Google Blog', 'google-blog-tw': 'Google Blog Taiwan', 'google-search-central': 'Google Search Central', 'meta-newsroom': 'Meta Newsroom',
  'youtube-blog': 'YouTube Blog', 'line-today': 'LINE TODAY', nownews: 'NOWnews', tvbs: 'TVBS', setn: 'SETN',
};
const day = (iso) => { const { d, m } = parts(iso); return `${d} ${MON[m - 1]}`; };
const dayZh = (iso) => { const { d, m } = parts(iso); return `${m}月${d}日`; };

const RIVAL_IDS = new Set(['nownews', 'tvbs', 'setn']);

/**
 * What the loaded events cover, in plain words, from what the collection runs actually reached (the manifest's coverage).
 * "Events to 5 Dec 2026. Platforms: from 1 Sep. Rival outlets: from 3 Dec, plus team-added records. NOWnews: team-added records only. ..."
 * Before any run has said what it reached, the planned window is shown instead.
 */
export function coverageText(cov, lang) {
  const c = { ...DEFAULT_COVERAGE, ...cov };
  if (c.platform_from === undefined) return plannedText(c, lang);
  const b = parts(c.events_to);
  const missing = (c.not_reached ?? []).map((id) => ({ id, name: SOURCE_NAME[id] ?? id }));
  const rivalsOnlyTeam = missing.filter((m) => RIVAL_IDS.has(m.id)).map((m) => m.name);
  const platformsMissing = missing.filter((m) => !RIVAL_IDS.has(m.id)).map((m) => m.name);
  const team = c.team_added;
  if (lang === 'zh') {
    return [
      `事件資料至${b.y}年${b.m}月${b.d}日。`,
      `平台：自${c.platform_from ? dayZh(c.platform_from) : '尚無資料'}起。`,
      `競爭媒體：自${c.rival_from ? dayZh(c.rival_from) : '尚無資料'}起${team ? '，另有團隊補充紀錄' : ''}。`,
      ...rivalsOnlyTeam.map((n) => `${n}：僅有團隊補充紀錄。`),
      platformsMissing.length ? `尚未取得的平台來源：${platformsMissing.join('、')}。` : '',
      `較早的事件（${c.pending_from?.slice(0, 4) ?? 2025}年起）將按週分批補入。`,
    ].filter(Boolean).join('');
  }
  return [
    `Events to ${b.d} ${MON[b.m - 1]} ${b.y}.`,
    `Platforms: from ${c.platform_from ? day(c.platform_from) : 'no data yet'}.`,
    `Rival outlets: from ${c.rival_from ? day(c.rival_from) : 'no data yet'}${team ? ', plus team-added records' : ''}.`,
    ...rivalsOnlyTeam.map((n) => `${n}: team-added records only.`),
    platformsMissing.length ? `Platform sources not reached: ${platformsMissing.join(', ')}.` : '',
    `Earlier events (from ${MONTH[parts(c.pending_from ?? '2025-01-01').m - 1]} ${c.pending_from?.slice(0, 4) ?? 2025}) follow in weekly batches.`,
  ].filter(Boolean).join(' ');
}

/** The planned window, before any run has said what it reached. */
function plannedText(cov, lang) {
  const { events_from, events_to, pending_from, pending_to } = cov;
  const a = parts(events_from); const b = parts(events_to); const pf = pending_from && parts(pending_from); const pt = pending_to && parts(pending_to);
  if (lang === 'zh') {
    const loaded = `已載入事件：${a.y}年${a.m}月${a.d}日至${a.y === b.y ? '' : `${b.y}年`}${b.m}月${b.d}日。`;
    return pf && pt ? `${loaded}${pf.y}年${pf.m}月至${pt.y}年${pt.m}月的事件將按週分批補入。` : loaded;
  }
  const from = `${a.d} ${MON[a.m - 1]}${a.y === b.y ? '' : ` ${a.y}`}`;
  const loaded = `Events loaded: ${from} – ${b.d} ${MON[b.m - 1]} ${b.y}.`;
  return pf && pt ? `${loaded} ${MONTH[pf.m - 1]} ${pf.y} – ${MONTH[pt.m - 1]} ${pt.y} follow in weekly batches.` : loaded;
}
