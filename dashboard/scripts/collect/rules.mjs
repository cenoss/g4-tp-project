// PRD §2.5 (queries) and §2.7 (keep, drop, deduplicate) as pure functions over one candidate.
import { ACTOR_TERMS, DROP_PATTERNS, GLOBAL_TOPICS, GOVERNMENT_TERMS, OTHER_MARKETS, TOPIC_TERMS, WORLDWIDE_OR_ASIA } from './config.mjs';

export const isCjk = (s) => /[㐀-鿿]/.test(s);
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ASCII terms match whole words; short ones (LINE, Meta, EBC…) are case-sensitive so that "line" is not LINE.
function termRegex(term) {
  if (isCjk(term)) return new RegExp(escape(term));
  const flags = term.length <= 4 ? '' : 'i';
  return new RegExp(`(?<![A-Za-z0-9])${escape(term)}(?![A-Za-z0-9])`, term === term.toLowerCase() ? 'i' : flags);
}
const REGEX = new Map();
const re = (term) => REGEX.get(term) ?? REGEX.set(term, termRegex(term)).get(term);
const firstAt = (text, term) => { const m = re(term).exec(text); return m ? m.index : -1; };

// A byline such as 〔中央社〕 names who wrote a story, not who acted.
const BYLINE = /[〔【\[（(]\s*(?:中央社|聯合新聞網|自由時報|Yahoo新聞|東森新聞|EBC)[^〕】\])）]*[〕】\])）]/g;
export const cleanTitle = (title) => title.replace(BYLINE, ' ').replace(/\s+/g, ' ').trim();

/** Every (actor term, topic term) pair the item satisfies: actor term in the title, topic term in title or excerpt. */
export function matchQueries(item) {
  const title = cleanTitle(item.title);
  const body = `${title} ${item.excerpt ?? ''}`;
  const out = [];
  for (const [actor, terms] of Object.entries(ACTOR_TERMS)) {
    for (const actorTerm of terms.filter((t) => firstAt(title, t) >= 0)) {
      for (const [topic, tTerms] of Object.entries(TOPIC_TERMS)) {
        for (const topicTerm of tTerms.filter((t) => firstAt(body, t) >= 0)) out.push({ actor, actorTerm, topic, topicTerm });
      }
    }
  }
  return out;
}

/** The list of queries a run executes (PRD §2.5: actor term × topic term, Traditional Chinese then English). */
export function allQueries() {
  const out = [];
  for (const [actor, terms] of Object.entries(ACTOR_TERMS)) {
    for (const actorTerm of terms) {
      for (const [topic, tTerms] of Object.entries(TOPIC_TERMS)) {
        for (const topicTerm of tTerms) out.push({ actor, actorTerm, topic, topicTerm });
      }
    }
  }
  return out.sort((a, b) => Number(isCjk(b.actorTerm + b.topicTerm)) - Number(isCjk(a.actorTerm + a.topicTerm)));
}
export const queryText = (q) => `(${q.actorTerm}) AND (${q.topicTerm})`;
export const queryLanguage = (q) => (isCjk(q.actorTerm + q.topicTerm) ? 'zh' : 'en');

/**
 * Keep or drop one candidate. `source` may fix the actor (a platform's own newsroom) and may require a
 * Taiwan mention. Returns { keep, reason } or, when kept, { keep, actor, target, topics, mentions, queries }.
 */
export function classify(item, source, { from, to }) {
  if (!item.url || !item.date) return { keep: false, reason: 'no_link_or_date' };
  if (item.date < from || item.date > to) return { keep: false, reason: 'outside_window' };
  const title = cleanTitle(item.title ?? '');
  if (!title) return { keep: false, reason: 'no_title' };
  const text = `${title} ${item.excerpt ?? ''}`;
  for (const [reason, pattern] of DROP_PATTERNS) if (pattern.test(text)) return { keep: false, reason };
  // A platform's own post written for one other market is dropped unless it also says it applies worldwide or names Taiwan or Asia.
  if (source.fixedActor && OTHER_MARKETS.test(title) && !WORLDWIDE_OR_ASIA.test(text)) return { keep: false, reason: 'other_market' };

  const queries = matchQueries({ ...item, title });
  const topics = [...new Set(queries.map((q) => q.topic))];
  let actor = source.fixedActor ?? null;
  let target = '';
  const mentions = [];
  if (!actor) {
    const seen = [...new Set(queries.map((q) => q.actor))]
      .sort((a, b) => Math.min(...ACTOR_TERMS[a].map((t) => firstAt(title, t)).filter((i) => i >= 0)) - Math.min(...ACTOR_TERMS[b].map((t) => firstAt(title, t)).filter((i) => i >= 0)));
    // A rule change that names an in-scope actor is kept with Government as the actor (PRD §2.7 keep rule 3).
    const govTerm = GOVERNMENT_TERMS.some((t) => firstAt(title, t) >= 0);
    const actorsInTitle = [...new Set(Object.entries(ACTOR_TERMS).filter(([, ts]) => ts.some((t) => firstAt(title, t) >= 0)).map(([a]) => a))];
    if (!actorsInTitle.length) return { keep: false, reason: 'actor_not_in_title' };
    const ordered = seen.length ? seen : actorsInTitle;
    if (govTerm && !topics.length) topics.push('rules');
    if (!topics.length) return { keep: false, reason: 'no_topic' };
    actor = govTerm && !source.noGovernment ? 'Government' : ordered[0];
    const others = (actor === 'Government' ? ordered : ordered.slice(1));
    target = others[0] ?? '';
    mentions.push(...others);
  } else if (!topics.length) {
    // A platform's own post: it must still be about a query topic or one of the global subjects (news, search and AI answers, creator pay, content rules).
    const body = text;
    const hit = [
      ...Object.entries(TOPIC_TERMS).filter(([, ts]) => ts.some((t) => firstAt(body, t) >= 0)).map(([k]) => k),
      ...Object.entries(GLOBAL_TOPICS).filter(([, re]) => re.test(body)).map(([k]) => k),
    ];
    if (!hit.length) return { keep: false, reason: 'no_topic' };
    topics.push(...hit);
  }
  return { keep: true, actor, target, topics, mentions, queries };
}

// ───────── deduplication (PRD §2.7) ─────────
const bigrams = (s) => { const t = s.replace(/\s+/g, ''); const set = new Set(); for (let i = 0; i < t.length - 1; i++) set.add(t.slice(i, i + 2)); return set; };
export function similarity(a, b) {
  const x = bigrams(a); const y = bigrams(b);
  if (!x.size || !y.size) return 0;
  let n = 0; for (const g of x) if (y.has(g)) n++;
  return (2 * n) / (x.size + y.size);
}
export const daysApart = (a, b) => Math.abs(Math.round((Date.parse(a) - Date.parse(b)) / 864e5));

/** Same actor, titles that say the same thing, within 3 days: the same event. */
export const sameEvent = (a, b) => a.actor === b.actor && daysApart(a.date, b.date) <= 3 && similarity(a.title, b.title) >= 0.6;

/** ISO week (YYYY-Www) of a calendar date. */
export function isoWeek(date) {
  const d = new Date(`${date}T00:00:00Z`);
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day + 3);
  const y = d.getUTCFullYear();
  const jan4 = new Date(Date.UTC(y, 0, 4));
  const week = 1 + Math.round(((d - jan4) / 864e5 - 3 + ((jan4.getUTCDay() + 6) % 7)) / 7);
  return `${y}-W${String(week).padStart(2, '0')}`;
}
