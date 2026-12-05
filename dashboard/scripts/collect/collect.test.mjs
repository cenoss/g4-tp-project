// node --test scripts/collect : the rules the collectors must keep (robots.txt, keep/drop, deduplicate).
import test from 'node:test';
import assert from 'node:assert/strict';
import { allowedFor, hostBlocked, parseRobots } from './robots.mjs';
import { classify, isoWeek, sameEvent } from './rules.mjs';

const WIN = { from: '2026-09-01', to: '2026-12-05' };
const item = (title, over = {}) => ({ url: 'https://example.test/a', title, excerpt: '', date: '2026-11-03', ...over });

test('robots: the longest rule wins and Allow wins a tie', () => {
  const g = parseRobots('User-agent: *\nDisallow: /post/*\nAllow: /post/open\n\nUser-agent: ClaudeBot\nDisallow: /private\n');
  assert.equal(allowedFor(g, 'Claude-User', '/post/x'), false); // falls back to the * group
  assert.equal(allowedFor(g, 'Claude-User', '/post/open'), true);
  assert.equal(allowedFor(g, 'ClaudeBot', '/post/x'), true); // its own group replaces *
  assert.equal(allowedFor(g, 'ClaudeBot', '/private/a'), false);
  assert.equal(allowedFor(parseRobots('User-agent: *\nDisallow:\n'), 'ClaudeBot', '/x'), true);
});

test('robots: blocked outlets are never opened', () => {
  for (const u of ['https://udn.com/news/1', 'https://news.ltn.com.tw/x', 'https://www.cna.com.tw/x', 'https://tw.news.yahoo.com/x']) assert.equal(hostBlocked(u), true);
  assert.equal(hostBlocked('https://www.setn.com/news/1'), false);
});

test('keep: an actor in the title and a query topic', () => {
  const r = classify(item('Google 新聞基金開放媒體申請合作'), {}, WIN);
  assert.equal(r.keep, true);
  assert.equal(r.actor, 'Google');
});

test('drop: rumour, sponsored, opinion, passing mention, outside the window', () => {
  assert.equal(classify(item('據悉 Google 將推出新服務'), {}, WIN).reason, 'rumour');
  assert.equal(classify(item('【業配】Google 推出新服務'), {}, WIN).reason, 'sponsored');
  assert.equal(classify(item('評論：Meta 推出新功能'), {}, WIN).reason, 'opinion');
  assert.equal(classify(item('今天天氣很好，推出新菜單'), {}, WIN).reason, 'actor_not_in_title');
  assert.equal(classify(item('Google 推出新服務', { date: '2026-08-31' }), {}, WIN).reason, 'outside_window');
  assert.equal(classify(item('Google 推出新服務', { url: null }), {}, WIN).reason, 'no_link_or_date');
});

test('a byline is not an actor, and a short word is not LINE', () => {
  assert.equal(classify(item('〔中央社〕颱風將至 推出防颱措施'), {}, WIN).keep, false);
  assert.equal(classify(item('front line 推出新品'), {}, WIN).keep, false);
  assert.equal(classify(item('LINE TODAY 推出新聞影音分潤'), {}, WIN).actor, 'LINE');
});

test('a rule change that names an in-scope actor is kept with Government as the actor', () => {
  const r = classify(item('媒體議價法草案 Google 與 Meta 須付費'), {}, WIN);
  assert.equal(r.keep, true);
  assert.equal(r.actor, 'Government');
  assert.equal(r.target, 'Google');
});

test('a platform post is kept for a global subject when worldwide or Taiwan/Asia, dropped when for one other market', () => {
  const src = { fixedActor: 'Meta' };
  assert.equal(classify(item('Meta changes its news policy for publishers', { excerpt: 'Worldwide' }), src, WIN).keep, true);
  assert.equal(classify(item('Meta changes its news policy for publishers in Brazil'), src, WIN).reason, 'other_market');
  assert.equal(classify(item('Meta changes its news policy for publishers in Brazil and Taiwan'), src, WIN).keep, true);
  assert.equal(classify(item('Meta shows a new headset'), src, WIN).reason, 'no_topic');
});

test('deduplicate: same actor, similar title, within 3 days', () => {
  const a = { actor: 'TVBS', date: '2026-11-03', title: 'TVBS 推出 AI 新聞摘要功能' };
  assert.equal(sameEvent(a, { actor: 'TVBS', date: '2026-11-05', title: 'TVBS 推出AI新聞摘要功能上線' }), true);
  assert.equal(sameEvent(a, { actor: 'TVBS', date: '2026-11-09', title: 'TVBS 推出 AI 新聞摘要功能' }), false);
  assert.equal(sameEvent(a, { actor: 'SETN', date: '2026-11-03', title: 'TVBS 推出 AI 新聞摘要功能' }), false);
});

test('ISO week', () => {
  assert.equal(isoWeek('2026-11-02'), '2026-W45');
  assert.equal(isoWeek('2026-11-29'), '2026-W48');
});

import { isoSeconds, monthsOf } from './sources/youtube.mjs';

test('YouTube durations and months', () => {
  assert.equal(isoSeconds('PT59S'), 59);
  assert.equal(isoSeconds('PT3M'), 180);
  assert.equal(isoSeconds('PT1H2M3S'), 3723);
  assert.equal(isoSeconds('nonsense'), null);
  assert.deepEqual(monthsOf('2026-09-01', '2026-12-05'), ['2026-09', '2026-10', '2026-11', '2026-12']);
  assert.deepEqual(monthsOf('2025-11-15', '2026-02-01'), ['2025-11', '2025-12', '2026-01', '2026-02']);
});
