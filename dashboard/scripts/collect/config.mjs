// Settings and the fixed lists for the collectors (PRD v3 §2.4, §2.5, §2.7). One place for every constant.
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const DASHBOARD = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const REPO = join(DASHBOARD, '..');
// The three folders can be pointed elsewhere (ETL_INBOX, ETL_STAGING, ETL_VERIFIED) so tests never touch real data.
export const PATHS = {
  inbox: process.env.ETL_INBOX ?? join(REPO, 'data_inbox'),
  staging: process.env.ETL_STAGING ?? join(REPO, 'data_staging'),
  verified: process.env.ETL_VERIFIED ?? join(DASHBOARD, 'public', 'data'),
};

// Hermes runs from here, outside the project: run inside it, hermes updates itself.
export const HERMES_CWD = join(homedir(), 'work', 'hermes-runs');

// dashboard/.env holds YOUTUBE_API_KEY and optional EVENTS_FROM / EVENTS_TO. Real environment variables win.
const envFile = join(DASHBOARD, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const DATE = /^\d{4}-\d{2}-\d{2}$/;
function dateSetting(name, fallback) {
  const v = process.env[name] || fallback;
  if (!DATE.test(v) || Number.isNaN(Date.parse(v))) throw new Error(`${name} must be YYYY-MM-DD, got "${v}"`);
  return v;
}
// This release: 1 Sep – 5 Dec 2026. Later batches backfill by setting the window back to 2025-01-01.
export const EVENTS_FROM = dateSetting('EVENTS_FROM', '2026-09-01');
export const EVENTS_TO = dateSetting('EVENTS_TO', '2026-12-05');
if (EVENTS_FROM > EVENTS_TO) throw new Error(`EVENTS_FROM ${EVENTS_FROM} is after EVENTS_TO ${EVENTS_TO}`);
export const PRD_WINDOW = { from: '2025-01-01', to: '2026-12-31' };
export const WEEKLY_CAP = 50; // PRD §2.5 rule 3: candidates per actor per week

// Anthropic's crawlers (PRD §2.2). A page is read only when robots.txt allows all of them.
export const ROBOTS_AGENTS = ['ClaudeBot', 'Claude-User', 'Claude-SearchBot', 'anthropic-ai'];
// What the collectors send. Generic on purpose: no personal details.
export const USER_AGENT = 'ETLighthouseCollector/1.0 (student research project; public pages only)';

// PRD §2.2: never opened, whatever links lead there.
export const BLOCKED_HOSTS = [
  'udn.com', 'ltn.com.tw', 'cna.com.tw', // block Anthropic's crawler
  'yahoo.com', 'ebc.net.tw', // other reference outlets
  'similarweb.com', 'ahrefs.com', 'crowdtangle.com', 'newsapi.org', // sources listed as not used
];

// PRD §2.5 actor terms, grouped by the actor value they stand for (§2.6).
export const ACTOR_TERMS = {
  ETtoday: ['ETtoday', '東森新聞雲', '新聞雲', '東森新媒體', '東森國際'],
  Google: ['Google', '谷歌', 'Google新聞', 'Discover', 'AI摘要', 'AI Overviews', '新聞基金'],
  Meta: ['Meta', 'Facebook', '臉書', 'Instagram', 'Threads', '粉專'],
  LINE: ['LINE TODAY', 'LINE', 'LY Corp', '官方帳號'],
  YouTube: ['YouTube', 'Shorts', '短影音'],
  NOWnews: ['NOWnews', '今日新聞'],
  TVBS: ['TVBS'],
  SETN: ['三立', 'SETN'],
  'Yahoo News': ['Yahoo新聞'],
  UDN: ['聯合新聞網'],
  LTN: ['自由時報'],
  CNA: ['中央社'],
  EBC: ['東森新聞', 'EBC'],
};
// Rule-change terms (PRD §2.5, topic "Rules") that name a government body: the actor is then Government.
export const GOVERNMENT_TERMS = ['媒體議價法', '議價', '著作權', 'NCC', '數發部', '公平會', 'bargaining code', 'copyright'];

export const TOPIC_TERMS = {
  cooperation: ['合作', '簽約', '授權', '分潤', '新聞基金', '策略聯盟', 'partnership', 'licensing', 'revenue share', 'alliance'],
  competition: ['AI摘要', '零點擊', '流量下滑', '演算法', '降低觸及', 'zero-click', 'traffic drop', 'algorithm'],
  rival_action: ['推出', '上線', '新服務', 'AI導入', '短影音', '直播', '收購', '投資', '改組', 'launch', 'acquisition'],
  rules: ['媒體議價法', '議價', '著作權', 'NCC', '數發部', '公平會', 'bargaining code', 'copyright'],
  own_channel: ['APP', '會員', '訂閱', '電子報', '推播', '直接流量', 'app', 'newsletter', 'push notification'],
};

// A platform's own post is kept, wherever it was written, when it is about one of these subjects and applies worldwide
// or names Taiwan or Asia. Whether it matters to ETtoday is the Evidence Analyst's call (relevance), not a keep rule.
export const GLOBAL_TOPICS = {
  news_publishers: /\b(news|newsroom|publishers?|journalis[mt]s?|media outlets?)\b/i,
  search_ai_answers: /\b(search|AI Overviews?|AI Mode|AI answers?|Discover|SEO|ranking|crawl\w*|Search Console|spam)\b/i,
  creator_pay: /monetiz\w*|revenue share|Partner Program|payouts?|(creators?|artists?)[^.]{0,60}\b(pay|paid|earn\w*|revenue)\b/i,
  content_rules: /\b(policy|policies|guidelines?|content rules|copyright|misinformation|disclosures?|labels?|age (assurance|verification)|brand safety|Content ID)\b/i,
};
// A post written for one other market ("in Brazil") is not worldwide, unless it also says it is.
export const OTHER_MARKETS = /\b(Europe(an)?|EU|UK|U\.K\.|United Kingdom|Germany|France|Spain|Italy|Brazil|Mexico|Colombia|Canada|Australia|Africa|Nigeria|Kenya|U\.S\.|US|United States|Latin America|Middle East)\b/;
export const WORLDWIDE_OR_ASIA = /Taiwan|台灣|臺灣|Asia|APAC|Asia-Pacific|worldwide|global(ly)?|around the world|everywhere/i;

// PRD §2.7 drop rules 2 and 3, plus opinion (keep rule 5: a dated action or a number, not only opinion).
export const DROP_PATTERNS = [
  ['rumour', /傳出|據悉|市場傳聞/],
  ['sponsored', /廣告|業配|合作文|廣編|sponsored|advertorial/i],
  ['opinion', /社論|觀點|專欄|評論|投書|Opinion/],
];

// PRD §2.6 columns. staging and verified files carry exactly these.
export const EVENT_COLUMNS = [
  'event_id', 'event_date', 'actor', 'target', 'action_type', 'signal', 'relevance', 'responds_to',
  'summary_zh', 'summary_en', 'source_name', 'source_url', 'source_tier', 'checked_by', 'checked_date',
];
export const FIGURE_COLUMNS = [
  'figure_id', 'subject', 'metric', 'detail', 'period', 'value', 'unit',
  'source_name', 'source_url', 'source_tier', 'checked_by', 'checked_date',
];
