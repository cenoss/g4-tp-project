// What the loaded data covers, shown on every page. The manifest carries it (`coverage`); until a release
// says otherwise, this release's window applies. Dates are YYYY-MM-DD.
export const DEFAULT_COVERAGE = {
  events_from: '2026-09-01', events_to: '2026-12-05',
  pending_from: '2025-01-01', pending_to: '2026-08-31', // empty (null) once every batch is loaded
};

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const parts = (iso) => { const [y, m, d] = iso.split('-').map(Number); return { y, m, d }; };

/** "Events loaded: 1 Sep – 5 Dec 2026. January 2025 – August 2026 follow in weekly batches." */
export function coverageText(cov, lang) {
  const { events_from, events_to, pending_from, pending_to } = { ...DEFAULT_COVERAGE, ...cov };
  const a = parts(events_from); const b = parts(events_to); const pf = pending_from && parts(pending_from); const pt = pending_to && parts(pending_to);
  if (lang === 'zh') {
    const loaded = `已載入事件：${a.y}年${a.m}月${a.d}日至${a.y === b.y ? '' : `${b.y}年`}${b.m}月${b.d}日。`;
    return pf && pt ? `${loaded}${pf.y}年${pf.m}月至${pt.y}年${pt.m}月的事件將按週分批補入。` : loaded;
  }
  const from = `${a.d} ${MON[a.m - 1]}${a.y === b.y ? '' : ` ${a.y}`}`;
  const loaded = `Events loaded: ${from} – ${b.d} ${MON[b.m - 1]} ${b.y}.`;
  return pf && pt ? `${loaded} ${MONTH[pf.m - 1]} ${pf.y} – ${MONTH[pt.m - 1]} ${pt.y} follow in weekly batches.` : loaded;
}
