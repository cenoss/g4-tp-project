// Generates SAMPLE data files in public/data that follow the PRD v3 schemas (§2.6, §4.4, §5.5, §5.7).
// Everything here is FICTIONAL: the moves, ratings, recommendations and figures are illustrative scenarios
// written to look like a realistic weekly run, not findings. No real people are named; source links point
// to example.org. manifest.json carries "sample": true, which makes the dashboard show the SAMPLE banner
// and tags. Replace these files with verified exports to go live.
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
// Weekly triggers, rating changes, EMI context and derived ratings come from the dashboard's own rules.
import {
  daysBetween, emiWeek, evaluateTriggers, firedTriggers, likelihoodFor, monitoringFor, priorityFor, ratingChanges, verdictFor,
} from '../src/lib/model.js';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data');
const RUN_DATE = '2026-11-30';
const CHECKER = 'Member A'; // placeholder reviewer: no real people are named
const SECOND = 'Member B';

// Deterministic PRNG, used only for the price walk and subscriber noise, so regenerating gives identical files.
let seed = 20261130;
const rand = () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const r2 = (x) => Math.round(x * 100) / 100;
const addDays = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
const src = (id) => `https://example.org/sample/${id}`;

const csvCell = (v) => {
  if (v === null || v === undefined) return '';
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const toCsv = (rows) => {
  const cols = Object.keys(rows[0]);
  return [cols.join(','), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(','))].join('\n') + '\n';
};

// ───────── events.json: one row per verified move (§2.6) ─────────
// [date, actor, target, action_type, signal, relevance, responds_to (index into this list), en, zh, source, tier]
const MOVES = [
  ['2025-02-11', 'Meta', 'market', 'rules_policy', 'competition', 'moderate', null, 'Facebook feed update lowers the reach of link posts from news pages', '臉書動態更新，降低新聞粉專連結貼文觸及', 'ETtoday news site', 3],
  ['2025-03-04', 'ETtoday', 'market', 'new_product_service', 'neutral', 'moderate', null, 'ETtoday relaunches its app with personalised push alerts', 'ETtoday 改版 APP，推出個人化推播', 'ETtoday news site', 2],
  ['2025-03-27', 'SETN', 'ETtoday', 'new_product_service', 'competition', 'high', 1, 'SETN app adds personalised push and a live-news tab', '三立 APP 新增個人化推播與直播新聞分頁', 'SETN news site', 2],
  ['2025-05-20', 'Google', 'market', 'ai_technology', 'competition', 'high', null, 'AI Overviews adds full Traditional Chinese support in Taiwan', 'AI 摘要全面支援繁體中文', 'TVBS news site', 3],
  ['2025-06-10', 'ETtoday', 'Other', 'alliance_partnership', 'cooperation', 'moderate', 3, 'ETtoday House signs listing partnerships with property agencies', 'ETtoday 房產雲與房仲業者簽訂物件合作', 'ETtoday news site', 2],
  ['2025-07-08', 'LINE', 'ETtoday', 'alliance_partnership', 'cooperation', 'high', null, 'LINE TODAY renews ETtoday carriage with a revenue share', 'LINE TODAY 與 ETtoday 續約，採分潤模式', 'LINE TODAY pages', 2],
  ['2025-08-06', 'Government', 'Google', 'rules_policy', 'competition', 'moderate', null, 'Legislative Yuan committee opens review of the draft news bargaining bill', '立法院委員會審查媒體議價法草案', 'Legislative Yuan open data', 1],
  ['2025-09-16', 'TVBS', 'YouTube', 'alliance_partnership', 'competition', 'moderate', null, 'TVBS signs a YouTube live-news partnership', 'TVBS 與 YouTube 簽訂直播新聞合作', 'TVBS news site', 2],
  ['2025-10-21', 'NOWnews', 'market', 'organisation_staffing', 'neutral', 'low', null, 'NOWnews restructures its newsroom and merges two desks', 'NOWnews 改組編輯台，合併兩個中心', 'NOWnews news site', 2],
  ['2025-11-18', 'YouTube', 'market', 'new_product_service', 'competition', 'moderate', null, 'YouTube expands its Shorts news shelf in Taiwan', 'YouTube 在台擴大 Shorts 新聞專區', 'SETN news site', 3],
  ['2025-12-09', 'ETtoday', 'YouTube', 'new_product_service', 'neutral', 'moderate', 9, 'ETtoday launches daily Shorts news briefings', 'ETtoday 推出每日 Shorts 新聞快報', 'ETtoday news site', 2],
  ['2026-01-20', 'Google', 'ETtoday', 'alliance_partnership', 'cooperation', 'high', null, 'Google news fund opens its 2026 grant round to Taiwanese publishers', 'Google 新聞基金開放 2026 年度申請', 'ETtoday news site', 3],
  ['2026-02-24', 'SETN', 'market', 'ai_technology', 'competition', 'high', null, 'SETN rolls out AI-assisted video subtitles and summaries', '三立導入 AI 影音字幕與摘要', 'SETN news site', 2],
  ['2026-03-17', 'ETtoday', 'market', 'ai_technology', 'neutral', 'moderate', 12, 'ETtoday extends its AI tools to video editing', 'ETtoday 將 AI 工具擴及影音剪輯', 'ETtoday news site', 2],
  ['2026-04-14', 'Meta', 'market', 'rules_policy', 'competition', 'high', null, 'Meta ends its Facebook news tab test in Taiwan', 'Meta 結束臉書新聞分頁在台測試', 'NOWnews news site', 3],
  ['2026-05-12', 'LINE', 'market', 'new_product_service', 'cooperation', 'moderate', null, 'LINE TODAY adds video slots for publishers', 'LINE TODAY 新增媒體影音版位', 'LINE TODAY pages', 2],
  ['2026-06-09', 'UDN', 'LTN', 'alliance_partnership', 'cooperation', 'moderate', null, 'UDN and LTN form a copyright alliance on AI licensing', '聯合與自由組成 AI 授權著作權聯盟', 'TVBS news site', 3],
  ['2026-07-07', 'Government', 'Google', 'rules_policy', 'both', 'moderate', null, 'Fair Trade Commission opens an inquiry into the search ad market', '公平會調查搜尋廣告市場', 'Fair Trade Commission', 1],
  ['2026-08-18', 'Google', 'market', 'ai_technology', 'competition', 'high', null, 'AI Overviews starts appearing on more news queries', 'AI 摘要開始出現在更多新聞查詢', 'ETtoday news site', 3],
  ['2026-09-08', 'NOWnews', 'Google', 'alliance_partnership', 'competition', 'moderate', null, 'NOWnews joins a Google news licensing programme', 'NOWnews 加入 Google 新聞授權計畫', 'NOWnews news site', 2],
  ['2026-09-29', 'TVBS', 'market', 'new_product_service', 'competition', 'moderate', null, 'TVBS launches a members-only live programme', 'TVBS 推出會員限定直播節目', 'TVBS news site', 2],
  // 2026-W45 (Nov 2–8)
  ['2026-11-03', 'Google', 'ETtoday', 'rules_policy', 'competition', 'high', null, 'Google news fund terms now favour AI licensing deals', 'Google 新聞基金條款轉向 AI 授權合作', 'ETtoday news site', 3],
  ['2026-11-05', 'SETN', 'LINE', 'alliance_partnership', 'competition', 'moderate', null, 'SETN signs a LINE official account push partnership', '三立與 LINE 官方帳號簽訂推播合作', 'SETN news site', 2],
  ['2026-11-06', 'Government', 'market', 'rules_policy', 'cooperation', 'high', null, 'News bargaining bill passes first reading in committee', '媒體議價法草案委員會初審通過', 'Legislative Yuan open data', 1],
  // 2026-W46 (Nov 9–15)
  ['2026-11-10', 'Meta', 'market', 'rules_policy', 'competition', 'high', null, 'Meta cuts link reach for news pages on Facebook and Threads', 'Meta 降低臉書與 Threads 新聞連結觸及', 'TVBS news site', 3],
  ['2026-11-11', 'ETtoday', 'market', 'new_product_service', 'neutral', 'moderate', null, 'ETtoday launches a newsletter bundle for app members', 'ETtoday 為 APP 會員推出電子報組合', 'ETtoday news site', 2],
  ['2026-11-13', 'NOWnews', 'ETtoday', 'new_product_service', 'competition', 'moderate', 25, 'NOWnews launches a daily email newsletter', 'NOWnews 推出每日電子報', 'NOWnews news site', 2],
  // 2026-W47 (Nov 16–22): quiet week, no qualifying move
  // 2026-W48 (Nov 23–29)
  ['2026-11-24', 'Google', 'market', 'ai_technology', 'competition', 'high', null, 'AI Overviews adds a news carousel above top stories', 'AI 摘要於熱門新聞上方加入新聞輪播', 'SETN news site', 3],
  ['2026-11-25', 'LINE', 'ETtoday', 'alliance_partnership', 'cooperation', 'high', null, 'LINE TODAY proposes a video revenue-share pilot to publishers', 'LINE TODAY 向媒體提出影音分潤試辦', 'LINE TODAY pages', 2],
  ['2026-11-27', 'TVBS', 'market', 'ai_technology', 'competition', 'high', 27, 'TVBS adds AI news summaries to its app', 'TVBS APP 加入 AI 新聞摘要', 'TVBS news site', 2],
];

const seqByDate = {};
const events = MOVES.map(([date, actor, target, action_type, signal, relevance, , en, zh, source, tier]) => {
  const d = date.replaceAll('-', '');
  seqByDate[d] = (seqByDate[d] ?? 0) + 1;
  return {
    event_id: `EV-${d}-${String(seqByDate[d]).padStart(3, '0')}`,
    event_date: date, actor, target, action_type, signal, relevance,
    responds_to: null, lag_days: null,
    summary_en: en, summary_zh: zh,
    source_name: source, source_url: null, source_tier: tier,
    checked_by: CHECKER, checked_date: addDays(date, 2),
  };
});
// PRD example record keeps its ID.
events[6].event_id = 'EV-20250806-002';
events.forEach((e) => { e.source_url = src(e.event_id); });
MOVES.forEach((m, i) => {
  if (m[6] == null) return;
  const prev = events[m[6]];
  events[i].responds_to = prev.event_id;
  events[i].lag_days = daysBetween(prev.event_date, events[i].event_date);
});
const ev = (date, n = 0) => events.filter((e) => e.event_date === date)[n].event_id;

// ───────── figures.csv: one row per subject, metric and period (§2.6) ─────────
const figures = [];
const fig = (subject, metric, detail, period, value, unit, source_name, tier, checked_date) => {
  const figure_id = `FIG-${String(figures.length + 1).padStart(4, '0')}`;
  figures.push({ figure_id, subject, metric, detail, period: String(period), value, unit, source_name, source_url: src(figure_id), source_tier: tier, checked_by: CHECKER, checked_date });
  return figure_id;
};
const findFig = (subject, metric, period, detail = null) =>
  figures.find((f) => f.subject === subject && f.metric === metric && f.period === String(period) && f.detail === detail)?.figure_id;

// C1: weekly use and trust by brand (Reuters Institute DNR, annual)
const DNR = {
  ETtoday: [[32, 44], [31, 45], [30, 46]],
  'Yahoo News': [[38, 41], [37, 40], [36, 40]],
  TVBS: [[26, 38], [25, 38], [25, 37]],
  SETN: [[24, 33], [24, 34], [23, 34]],
  LTN: [[23, 42], [22, 42], [22, 41]],
  UDN: [[22, 47], [20, 46], [19, 46]],
  NOWnews: [[14, 30], [13, 31], [12, 31]],
};
const DNR_CHECKED = { 2024: '2024-06-21', 2025: '2025-06-20', 2026: '2026-06-19' };
for (const [brand, rows] of Object.entries(DNR)) {
  rows.forEach(([use, trust], i) => {
    const y = 2024 + i;
    fig(brand, 'weekly_use_pct', null, y, use, 'pct', 'Reuters Institute Digital News Report', 1, DNR_CHECKED[y]);
    fig(brand, 'trust_pct', null, y, trust, 'pct', 'Reuters Institute Digital News Report', 1, DNR_CHECKED[y]);
  });
}

// C2: ETtoday traffic by channel (EMI annual report, MOPS). The 2026 report is not yet released.
const MIX = { 2024: [45.2, 34.0, 12.6, 8.2], 2025: [47.5, 36.3, 10.1, 6.1] };
const MIX_CHECKED = { 2024: '2025-06-02', 2025: '2026-06-01' };
for (const [y, vals] of Object.entries(MIX)) {
  ['direct', 'app', 'search', 'social'].forEach((ch, i) => fig('ETtoday', 'traffic_share_pct', ch, y, vals[i], 'pct', 'EMI annual report (MOPS)', 1, MIX_CHECKED[y]));
}

// C3: YouTube subscribers by outlet, monthly (YouTube Data API v3)
const YT = { ETtoday: [4.20, 5.10], TVBS: [6.00, 6.90], SETN: [5.00, 5.95], NOWnews: [0.90, 1.02] };
const months = [];
for (let y = 2024; y <= 2026; y++) for (let m = 1; m <= 12; m++) if (y < 2026 || m <= 11) months.push(`${y}-${String(m).padStart(2, '0')}`);
for (const [outlet, [a, b]] of Object.entries(YT)) {
  months.forEach((mo, i) => {
    const t = i / (months.length - 1);
    const v = (a + (b - a) * t + (rand() - 0.5) * 0.02) * 1e6;
    const [y, m] = mo.split('-').map(Number);
    const checked = new Date(Date.UTC(y, m, 3)).toISOString().slice(0, 10);
    fig(outlet, 'youtube_subscribers', null, mo, Math.round(v / 1000) * 1000, 'count', 'YouTube Data API v3', 1, checked);
  });
}

// Parent-company context: EMI revenue by segment (MOPS, annual)
const SEG = { 2024: { new_media: 3850, new_retail: 2920, other: 1460 }, 2025: { new_media: 4120, new_retail: 3050, other: 1510 } };
for (const [y, segs] of Object.entries(SEG)) {
  for (const [s, v] of Object.entries(segs)) fig('EMI', 'revenue_ntd_m', s, y, v, 'ntd_m', 'EMI annual report (MOPS)', 1, MIX_CHECKED[y]);
}

// Competition pressure evidence: Taiwan digital ad spend by format (DMA, annual). The 2025 report lands in W48.
const ADS = { 2024: [148.2, 221.5, 96.4, 71.8], 2025: [152.9, 238.0, 92.1, 80.6] };
const ADS_CHECKED = { 2024: '2025-07-10', 2025: '2026-11-25' };
for (const [y, vals] of Object.entries(ADS)) {
  ['search', 'social', 'display', 'video'].forEach((f, i) => fig('market', 'ad_spend_ntd_100m', f, y, vals[i], 'ntd_100m', 'DMA Taiwan digital ad spend report', 1, ADS_CHECKED[y]));
}

// Rival profile: app rating (Google Play) and registered capital (company registration)
for (const [o, v] of Object.entries({ ETtoday: 4.3, NOWnews: 3.9, TVBS: 4.5, SETN: 4.4 })) fig(o, 'app_rating', null, '2026-11', v, 'rating', 'Google Play', 2, '2026-11-20');
for (const [o, v] of Object.entries({ ETtoday: 1200, NOWnews: 380, TVBS: 2000, SETN: 1600 })) fig(o, 'capital_ntd_m', null, '2026-04', v, 'ntd_m', 'Company registration', 1, '2026-04-10');

// ───────── emi_stock_daily.csv: synthetic random walk on weekdays ─────────
const stock = [];
let close = 18.6;
for (let d = '2024-01-02'; d <= '2026-11-27'; d = addDays(d, 1)) {
  const wd = new Date(d).getUTCDay();
  if (wd === 0 || wd === 6) continue;
  const prev = close;
  close = r2(Math.max(8, close * (1 + (rand() - 0.49) * 0.03)));
  stock.push({ date: d, close, change_pct: stock.length ? r2((close / prev - 1) * 100) : null });
}

// ───────── verdicts.json: one row per platform and rating round (§2.3, §4.4) ─────────
const V = (platform, rated_date, cooperation_value, competition_pressure, reason_en, reason_zh, evidence_ids) => ({
  platform, cooperation_value, competition_pressure, verdict: verdictFor(cooperation_value, competition_pressure),
  reason_en, reason_zh, evidence_ids, rated_by: 'Strategy pair', rated_date,
});
const dnrE = findFig('ETtoday', 'weekly_use_pct', 2026);
const searchMix = findFig('ETtoday', 'traffic_share_pct', 2025, 'search');
const socialMix = findFig('ETtoday', 'traffic_share_pct', 2025, 'social');
const verdicts = [
  V('Google', '2026-06-30', 'high', 'moderate', 'Search and the news fund still bring clear gains; AI Overviews takes some clicks.', '搜尋與新聞基金仍帶來明確效益；AI 摘要分走部分點擊。', [ev('2026-01-20'), ev('2025-05-20'), searchMix]),
  V('Google', '2026-09-30', 'high', 'high', 'AI Overviews now answers more news queries, a direct hit on search readers.', 'AI 摘要涵蓋更多新聞查詢，直接衝擊搜尋讀者。', [ev('2026-01-20'), ev('2026-08-18'), searchMix]),
  V('Google', '2026-11-26', 'high', 'high', 'Re-checked after the news carousel: both ratings stay High.', '新聞輪播上線後重新檢視：兩項評等維持高。', [ev('2026-11-03'), ev('2026-11-24'), searchMix]),
  V('Meta', '2026-06-30', 'moderate', 'moderate', 'Facebook still reaches many readers, but link reach keeps falling.', '臉書仍觸及大量讀者，但連結觸及持續下滑。', [ev('2025-02-11'), ev('2026-04-14'), socialMix]),
  V('Meta', '2026-09-30', 'moderate', 'moderate', 'No new evidence this quarter; ratings unchanged.', '本季無新證據，評等不變。', [ev('2026-04-14'), socialMix]),
  V('Meta', '2026-11-12', 'low', 'moderate', 'The link-reach cut leaves little gain from Facebook and Threads.', '連結觸及下修後，臉書與 Threads 帶來的效益有限。', [ev('2026-11-10'), ev('2026-04-14'), socialMix]),
  V('LINE', '2026-06-30', 'high', 'low', 'LINE TODAY carriage pays a revenue share and reaches a large audience.', 'LINE TODAY 上架採分潤，且觸及廣大讀者。', [ev('2025-07-08'), ev('2026-05-12')]),
  V('LINE', '2026-09-30', 'high', 'low', 'Carriage and new video slots keep the gain clear.', '上架合作與新影音版位維持明確效益。', [ev('2025-07-08'), ev('2026-05-12')]),
  V('YouTube', '2026-06-30', 'moderate', 'insufficient_evidence', 'Shorts brings reach, but there are too few records on what YouTube takes.', 'Shorts 帶來觸及，但 YouTube 造成的影響紀錄不足。', [ev('2025-11-18'), ev('2025-12-09')]),
  V('YouTube', '2026-09-30', 'moderate', 'insufficient_evidence', 'Still only one verified record on competition pressure.', '競爭壓力仍只有一筆已驗證紀錄。', [ev('2025-11-18'), ev('2025-12-09')]),
];

// ───────── outlets.json: ETtoday (profile only) and the three rival outlets (§4.2, §4.4) ─────────
const cell = (en, zh, ids) => ({ en, zh, ids: ids.filter(Boolean) });
const PROFILES = {
  ETtoday: {
    audience_brand: cell('2nd in weekly online reach; trust rising', '每週網路觸及第二；信任度上升', [dnrE, findFig('ETtoday', 'trust_pct', 2026), findFig('ETtoday', 'youtube_subscribers', '2026-11')]),
    content: cell('Breaking news, entertainment, pets, property; daily Shorts', '即時新聞、娛樂、寵物、房產；每日 Shorts', [ev('2025-12-09')]),
    channels: cell('Website, app, LINE TODAY, YouTube, Facebook', '網站、APP、LINE TODAY、YouTube、臉書', [ev('2025-07-08'), searchMix]),
    technology: cell('AI tools in writing and video editing', 'AI 工具用於撰稿與影音剪輯', [ev('2026-03-17'), findFig('ETtoday', 'app_rating', '2026-11')]),
    finances_partners: cell('EMI group; property-agency partners', '東森國際集團；房仲合作夥伴', [ev('2025-06-10'), findFig('ETtoday', 'capital_ntd_m', '2026-04')]),
  },
  NOWnews: {
    audience_brand: cell('Smaller reach; trust close to ETtoday', '觸及較小；信任度接近 ETtoday', [findFig('NOWnews', 'weekly_use_pct', 2026), findFig('NOWnews', 'trust_pct', 2026)]),
    content: cell('Breaking and local news, now a daily newsletter', '即時與地方新聞，新增每日電子報', [ev('2026-11-13')]),
    channels: cell('Website, app, newsletter; Google licensing', '網站、APP、電子報；Google 授權', [ev('2026-09-08')]),
    technology: cell('App rated below peers', 'APP 評分低於同業', [findFig('NOWnews', 'app_rating', '2026-11')]),
    finances_partners: cell('Smaller capital; newsroom restructured', '資本額較小；編輯台改組', [ev('2025-10-21'), findFig('NOWnews', 'capital_ntd_m', '2026-04')]),
  },
  TVBS: {
    audience_brand: cell('Strong TV brand; largest YouTube audience', 'TV 品牌強；YouTube 訂閱最多', [findFig('TVBS', 'youtube_subscribers', '2026-11'), findFig('TVBS', 'trust_pct', 2026)]),
    content: cell('TV news, live programmes, members-only shows', '電視新聞、直播節目、會員限定節目', [ev('2026-09-29')]),
    channels: cell('Cable TV, YouTube live, app', '有線電視、YouTube 直播、APP', [ev('2025-09-16')]),
    technology: cell('AI summaries in its app', 'APP 加入 AI 摘要', [ev('2026-11-27'), findFig('TVBS', 'app_rating', '2026-11')]),
    finances_partners: cell('Large capital; YouTube partnership', '資本額大；與 YouTube 合作', [findFig('TVBS', 'capital_ntd_m', '2026-04'), ev('2025-09-16')]),
  },
  SETN: {
    audience_brand: cell('Reach close to TVBS; growing YouTube audience', '觸及接近 TVBS；YouTube 訂閱成長', [findFig('SETN', 'weekly_use_pct', 2026), findFig('SETN', 'youtube_subscribers', '2026-11')]),
    content: cell('TV and online news, live news tab', '電視與網路新聞、直播新聞分頁', [ev('2025-03-27')]),
    channels: cell('Cable TV, app, YouTube, LINE official account', '有線電視、APP、YouTube、LINE 官方帳號', [ev('2026-11-05')]),
    technology: cell('AI video subtitles and summaries', 'AI 影音字幕與摘要', [ev('2026-02-24'), findFig('SETN', 'app_rating', '2026-11')]),
    finances_partners: cell('Large capital; LINE push partnership', '資本額大；與 LINE 推播合作', [findFig('SETN', 'capital_ntd_m', '2026-04'), ev('2026-11-05')]),
  },
};
const O = (outlet, rated_date, mc, rs, a, m, c, evidence_ids) => ({
  outlet, market_commonality: mc, resource_similarity: rs,
  monitoring_priority: mc ? monitoringFor(mc, rs) : null,
  awareness: a, motivation: m, capability: c,
  response_likelihood: a ? likelihoodFor(a, m, c) : null,
  profile: PROFILES[outlet], evidence_ids, rated_by: 'Strategy pair', rated_date,
});
const outlets = [
  O('ETtoday', '2026-09-30', null, null, null, null, null, []),
  O('NOWnews', '2026-06-30', 'high', 'moderate', 'high', 'high', 'low', [ev('2025-10-21'), findFig('NOWnews', 'weekly_use_pct', 2026)]),
  O('NOWnews', '2026-09-30', 'high', 'moderate', 'high', 'high', 'low', [ev('2026-09-08'), ev('2025-10-21')]),
  O('NOWnews', '2026-11-14', 'high', 'moderate', 'high', 'high', 'moderate', [ev('2026-11-13'), ev('2026-09-08')]),
  O('TVBS', '2026-06-30', 'moderate', 'low', 'high', 'moderate', 'high', [ev('2025-09-16'), findFig('TVBS', 'youtube_subscribers', '2026-06')]),
  O('TVBS', '2026-09-30', 'moderate', 'low', 'high', 'moderate', 'high', [ev('2026-09-29'), ev('2025-09-16')]),
  O('SETN', '2026-06-30', 'moderate', 'low', 'high', 'moderate', 'high', [ev('2026-02-24')]),
  O('SETN', '2026-09-30', 'high', 'high', 'high', 'high', 'high', [ev('2026-02-24'), findFig('SETN', 'weekly_use_pct', 2026)]),
];

// ───────── recommendations.json: action cards (§5.5) ─────────
// Bilingual text fields (action/rationale/goal/owner_role with _en/_zh) are a schema addition for the bilingual site.
const R = (n, player, verdict, lever, impact, feasibility, horizon, revisit_trigger, status, evidence_ids, t) => ({
  rec_id: `REC-${String(n).padStart(3, '0')}`, player, verdict, lever,
  action_en: t[0], action_zh: t[1], rationale_en: t[2], rationale_zh: t[3], goal_en: t[4], goal_zh: t[5],
  evidence_ids, impact, feasibility, priority: priorityFor(impact, feasibility), horizon,
  owner_role_en: t[6], owner_role_zh: t[7], revisit_trigger, status, approved_by: status === 'approved' ? SECOND : null,
});
const recommendations = [
  R(1, 'LINE', 'partner', 'players', 'high', 'high', 'now', 'platform_move', 'approved', [ev('2026-11-25'), ev('2025-07-08')], [
    'Join the LINE TODAY video revenue-share pilot with ETtoday Pets and 星光雲 clips.', '以 ETtoday 寵物雲與星光雲短片加入 LINE TODAY 影音分潤試辦。',
    'LINE is a clear partner and pays a share; rivals are already taking LINE slots.', 'LINE 為明確合作夥伴且有分潤；對手已在搶 LINE 版位。',
    'Platform revenue from LINE: up', 'LINE 平台收入：上升', 'Partnerships', '平台合作']),
  R(2, 'Google', 'both', 'rules', 'high', 'low', 'next', 'platform_move', 'approved', [ev('2026-11-03'), ev('2026-01-20')], [
    'Negotiate AI-licensing terms under the revised news fund, keeping full stories off the licence.', '依新版新聞基金洽談 AI 授權條款，全文內容不納入授權。',
    'The fund now favours AI licensing; terms set now shape what AI Overviews can reuse.', '基金條款轉向 AI 授權，現在談定的條款決定 AI 摘要可再利用的範圍。',
    'Licensing revenue from Google: up', 'Google 授權收入：上升', 'Partnerships and legal', '平台合作與法務']),
  R(3, 'Google', 'both', 'tactics', 'high', 'high', 'now', 'platform_move', 'approved', [ev('2026-11-24'), searchMix], [
    'Send headline summaries to Discover and keep explainers and video first on the app.', '將標題摘要提供給 Discover，深度解析與影音優先放在 APP。',
    'AI Overviews takes clicks on plain answers; depth and video still pull readers to owned channels.', 'AI 摘要搶走簡答點擊；深度與影音仍能把讀者帶回自有通路。',
    'Share of visits that are direct or via the app: up', '直接與 APP 造訪占比：上升', 'Audience growth', '讀者成長']),
  R(4, 'all', null, 'rules', 'low', 'high', 'now', 'rules', 'approved', [ev('2026-11-06'), events[6].event_id], [
    'Join the publisher coalition backing the bargaining bill at committee stage.', '加入支持媒體議價法的出版者聯盟，參與委員會階段。',
    'The bill passed first reading; a coalition adds weight at low cost. Rivals are likely allies here.', '草案已初審通過；聯盟以低成本增加影響力，對手在此可能是盟友。',
    'Terms available to publishers under the bill: better', '議價法下出版者可得條件：改善', 'Corporate affairs', '公共事務']),
  R(5, 'Meta', 'rival', 'scope', 'high', 'high', 'now', 'platform_move', 'approved', [ev('2026-11-10'), socialMix], [
    'Move Facebook audiences to the LINE official account and newsletters.', '將臉書受眾導向 LINE 官方帳號與電子報。',
    'Meta is now a rival: link reach was cut, so each follower moved to an owned channel is kept.', 'Meta 已轉為對手：連結觸及遭下修，每位導回自有通路的讀者都能留住。',
    'Share of visits from social platforms: down', '社群平台造訪占比：下降', 'Audience growth', '讀者成長']),
  R(6, 'SETN', null, 'players', 'low', 'high', 'next', 'rival_move', 'approved', [ev('2026-11-05')], [
    'Secure LINE official-account push slots for ETtoday Pets and 星光雲.', '為寵物雲與星光雲爭取 LINE 官方帳號推播版位。',
    'SETN has signed a LINE push deal; matching it protects reach on the phone home screen.', '三立已與 LINE 簽訂推播合作；跟進可保住手機主畫面的觸及。',
    'Reach of LINE official accounts: up', 'LINE 官方帳號觸及：上升', 'Audience growth', '讀者成長']),
  R(7, 'NOWnews', null, 'added_value', 'high', 'high', 'next', 'rival_move', 'approved', [ev('2026-11-13'), ev('2026-11-11')], [
    'Add member-only newsletter features NOWnews cannot match, such as local alerts.', '為會員電子報加入 NOWnews 難以跟進的功能，例如地方快訊。',
    'NOWnews answered ETtoday’s bundle in two days, but its capability is limited, so a fast follow-up widens the gap.', 'NOWnews 兩天內跟進，但能力有限，快速加碼可拉開差距。',
    'Newsletter subscribers: up', '電子報訂閱數：上升', 'Product', '產品']),
  R(8, 'TVBS', null, 'tactics', 'high', 'low', 'later', 'rival_move', 'draft', [ev('2026-11-27')], [
    'Add editor-reviewed AI summaries to the app, competing on verified local reporting.', '在 APP 加入經編輯審核的 AI 摘要，以查證過的在地報導做出區隔。',
    'TVBS added AI summaries; likely response from SETN too. Review keeps trust as the difference.', 'TVBS 已推出 AI 摘要，三立可能跟進；以審核機制維持信任優勢。',
    'App rating: up', 'APP 評分：上升', 'Product', '產品']),
  R(9, 'all', null, 'added_value', 'high', 'low', 'later', 'new_data', 'approved', [ev('2025-06-10')], [
    'Bring property agencies and vets into ETtoday House and Pets for bookings and tools.', '將房仲與獸醫引入房產雲與寵物雲，提供預約與工具服務。',
    'Services add value an AI answer cannot copy, so readers come for more than articles.', '服務提供 AI 答案無法複製的價值，讀者不只為文章而來。',
    'Share of visits that are direct or via the app: up', '直接與 APP 造訪占比：上升', 'Business development', '事業發展']),
  R(10, 'Meta', 'both', 'players', 'low', 'high', 'next', 'platform_move', 'draft', [ev('2026-04-14')], [
    'Keep a Facebook video presence without exclusive deals.', '維持臉書影音經營，但不簽獨家合作。',
    'Reopened after Meta’s verdict changed; to be rewritten for the Rival posture.', 'Meta 判定變更後重新開啟，需依對手態勢改寫。',
    'Video views on Facebook: steady', '臉書影音觀看數：持平', 'Audience growth', '讀者成長']),
];

// ───────── watch_briefs.json: one record per week (§5.7) ─────────
const WEEKS = [
  {
    week: '2026-W45', period_start: '2026-11-02', period_end: '2026-11-08', run_date: '2026-11-09', status: 'approved',
    headline_en: 'Google’s news fund now favours AI licensing, and the bargaining bill passed first reading.',
    headline_zh: 'Google 新聞基金轉向 AI 授權，媒體議價法草案初審通過。',
    moves: [
      { event_id: ev('2026-11-03'), response: 'cooperate_adapt', rec_ids: ['REC-002'] },
      { event_id: ev('2026-11-05'), response: 'respond_selectively', rec_ids: ['REC-006'] },
      { event_id: ev('2026-11-06'), response: 'cooperate_adapt', rec_ids: ['REC-004'] },
    ],
    watch_next: [{ date: '2026-11-12', label_en: 'Meta publisher briefing on feed ranking', label_zh: 'Meta 動態排序媒體說明會' }],
  },
  {
    week: '2026-W46', period_start: '2026-11-09', period_end: '2026-11-15', run_date: '2026-11-16', status: 'approved',
    headline_en: 'Meta is now rated a rival after cutting news link reach; move Facebook readers to owned channels.',
    headline_zh: 'Meta 降低新聞連結觸及，已轉為對手；將臉書讀者導回自有通路。',
    moves: [
      { event_id: ev('2026-11-10'), response: 'cooperate_adapt', rec_ids: ['REC-005', 'REC-010'] },
      { event_id: ev('2026-11-11'), response: 'monitor', rec_ids: [] },
      { event_id: ev('2026-11-13'), response: 'respond_fast', rec_ids: ['REC-007'] },
    ],
    watch_next: [{ date: '2026-11-20', label_en: 'Bargaining bill: second committee session', label_zh: '媒體議價法：委員會第二次審查' }],
  },
  {
    week: '2026-W47', period_start: '2026-11-16', period_end: '2026-11-22', run_date: '2026-11-23', status: 'approved',
    headline_en: 'No change this week.', headline_zh: '本週無變化。',
    moves: [],
    watch_next: [{ date: '2026-11-26', label_en: 'Google Search Central event for news publishers', label_zh: 'Google 搜尋中心新聞媒體活動' }],
  },
  {
    week: '2026-W48', period_start: '2026-11-23', period_end: '2026-11-29', run_date: RUN_DATE, status: 'draft',
    headline_en: null, headline_zh: null, // null until approved at H4
    moves: [
      { event_id: ev('2026-11-24'), response: 'cooperate_adapt', rec_ids: ['REC-003', 'REC-002'] },
      { event_id: ev('2026-11-25'), response: 'cooperate_adapt', rec_ids: ['REC-001'] },
      { event_id: ev('2026-11-27'), response: 'respond_selectively', rec_ids: ['REC-008'] },
    ],
    watch_next: [
      { date: '2026-12-02', label_en: 'LINE TODAY pilot terms due', label_zh: 'LINE TODAY 試辦條款截止' },
      { date: '2026-12-04', label_en: 'Bargaining bill: third committee session', label_zh: '媒體議價法：委員會第三次審查' },
    ],
  },
];
const watch_briefs = WEEKS.map((w) => {
  const win = { from: w.period_start, to: w.period_end };
  return {
    week: w.week, period_start: w.period_start, period_end: w.period_end, run_date: w.run_date,
    headline_en: w.headline_en, headline_zh: w.headline_zh,
    moves: w.moves,
    rating_changes: ratingChanges(verdicts, outlets, win),
    triggers_fired: firedTriggers(evaluateTriggers({ events, figures }, win)),
    emi_context: emiWeek(stock, win),
    watch_next: w.watch_next,
    status: w.status, approved_by: w.status === 'approved' ? SECOND : null,
  };
});

// ───────── write files + manifest ─────────
mkdirSync(OUT, { recursive: true });
const files = {
  'events.json': events,
  'figures.csv': figures,
  'emi_stock_daily.csv': stock,
  'verdicts.json': verdicts,
  'outlets.json': outlets,
  'recommendations.json': recommendations,
  'watch_briefs.json': watch_briefs,
};
const manifestFiles = [];
for (const [name, rows] of Object.entries(files)) {
  const text = name.endsWith('.csv') ? toCsv(rows) : `${JSON.stringify(rows, null, 2)}\n`;
  writeFileSync(join(OUT, name), text);
  manifestFiles.push({ name, rows: rows.length, checksum: createHash('sha256').update(text).digest('hex').slice(0, 16) });
}
const manifest = {
  version: '2026.11.30-sample',
  run_date: RUN_DATE,
  sample: true,
  headline_en: 'Keep LINE as a partner, co-opete with Google and cut dependence on Meta; decide on YouTube once there is enough evidence.',
  headline_zh: '持續與 LINE 合作，對 Google 採取競合，降低對 Meta 的依賴；YouTube 待證據充足後再判定。',
  files: manifestFiles,
  checked_by: null,
};
writeFileSync(join(OUT, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Wrote ${manifestFiles.length + 1} files to ${OUT}`);
for (const b of watch_briefs) console.log(b.week, JSON.stringify({ changes: b.rating_changes, triggers: b.triggers_fired, emi: b.emi_context }));
