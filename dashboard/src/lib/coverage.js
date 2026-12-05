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

/**
 * What the loaded events cover. Once a collection run has written `platform_from` and `rival_from`, the line states the
 * first day each group actually reaches; before that it falls back to the planned window.
 * "Events loaded to 5 Dec 2026: platform moves from 2 Dec; rival outlet moves from 4 Dec; plus team-added records. ..."
 */
export function coverageText(cov, lang) {
  const c = { ...DEFAULT_COVERAGE, ...cov };
  if (c.platform_from === undefined) return plannedText(c, lang);
  const b = parts(c.events_to);
  const names = (c.not_reached ?? []).map((id) => SOURCE_NAME[id] ?? id).join(', ');
  if (lang === 'zh') {
    const from = (a, all) => (a ? `${dayZh(a)}${all && all !== a ? `（所有來源自${dayZh(all)}）` : ''}` : '尚無');
    const bits = [`平台動態自${from(c.platform_from, c.platform_all_from)}`, `競爭媒體動態自${from(c.rival_from, c.rival_all_from)}`];
    return `已載入事件至${b.y}年${b.m}月${b.d}日：${bits.join('；')}${c.team_added ? '；另含團隊補充紀錄' : ''}。${names ? `尚未取得：${names}。` : ''}較早的事件（${c.pending_from?.slice(0, 4) ?? 2025}年起）將按週分批補入。`;
  }
  const from = (a, all) => (a ? `${day(a)}${all && all !== a ? ` (every source from ${day(all)})` : ''}` : 'none yet');
  const bits = [`platform moves from ${from(c.platform_from, c.platform_all_from)}`, `rival outlet moves from ${from(c.rival_from, c.rival_all_from)}`];
  return `Events loaded to ${b.d} ${MON[b.m - 1]} ${b.y}: ${bits.join('; ')}${c.team_added ? '; plus team-added records' : ''}. ${names ? `Not reached: ${names}. ` : ''}Earlier events (from ${MONTH[parts(c.pending_from ?? '2025-01-01').m - 1]} ${c.pending_from?.slice(0, 4) ?? 2025}) follow in weekly batches.`;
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
