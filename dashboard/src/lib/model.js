// PRD v3 decision rules (§2.3, §4.1, §5.3, §5.4, §5.6, §5.7). Pure functions: the views use them to
// re-check stored values, and the sample-data script imports them, so there is one copy of each rule.
// The PRD has no numeric scores, weights or formulas: only ratings, counts and day differences.

export const PLATFORMS = ['Google', 'Meta', 'LINE', 'YouTube'];
export const RIVALS = ['NOWnews', 'TVBS', 'SETN'];
export const REFERENCE = ['Yahoo News', 'UDN', 'LTN', 'CNA', 'EBC'];
export const ACTORS = ['ETtoday', ...PLATFORMS, ...RIVALS, ...REFERENCE, 'Government', 'Other'];

export const RATINGS = ['high', 'moderate', 'low', 'insufficient_evidence'];
export const VERDICTS = ['partner', 'both', 'rival', 'low_priority', 'none'];
export const MONITORING = ['priority', 'differentiation', 'potential', 'routine'];
export const ACTION_TYPES = [
  'new_product_service', 'ai_technology', 'marketing_promotion', 'alliance_partnership',
  'investment_acquisition', 'organisation_staffing', 'rules_policy',
];
export const SIGNALS = ['cooperation', 'competition', 'both', 'neutral'];
export const RELEVANCE = ['high', 'moderate', 'low'];
export const RESPONSES = ['monitor', 'cooperate_adapt', 'respond_fast', 'respond_selectively'];
export const LEVERS = ['players', 'added_value', 'rules', 'tactics', 'scope'];
export const PRIORITIES = ['do_first', 'strategic_bet', 'quick_win', 'deprioritise'];
export const HORIZONS = ['now', 'next', 'later'];
export const TRIGGERS = ['platform_move', 'rival_move', 'rules', 'new_data'];
export const PLATFORM_RATINGS = ['cooperation_value', 'competition_pressure'];
// Rival-outlet ratings tracked for changes: the two competitor-analysis ratings and response likelihood (§4.1).
export const OUTLET_RATINGS = ['market_commonality', 'resource_similarity', 'response_likelihood'];

const LEVEL = { low: 1, moderate: 2, high: 3 };

/** §2.3 platform verdict from comparing cooperation value and competition pressure. */
export function verdictFor(coop, comp) {
  if (!LEVEL[coop] || !LEVEL[comp]) return 'none'; // either is Insufficient evidence
  if (LEVEL[coop] > LEVEL[comp]) return 'partner';
  if (LEVEL[comp] > LEVEL[coop]) return 'rival';
  return coop === 'low' ? 'low_priority' : 'both';
}

/** §2.3 rival monitoring priority. Moderate reads as High; Insufficient evidence gives no priority yet (null). */
export function monitoringFor(mc, rs) {
  if (!LEVEL[mc] || !LEVEL[rs]) return null;
  const hi = (r) => LEVEL[r] >= 2;
  if (hi(mc)) return hi(rs) ? 'priority' : 'differentiation';
  return hi(rs) ? 'potential' : 'routine';
}

/** §4.1 AMC reading: a response is only as likely as the lowest of awareness, motivation and capability. */
export function likelihoodFor(awareness, motivation, capability) {
  const xs = [awareness, motivation, capability];
  if (xs.some((x) => !LEVEL[x])) return 'insufficient_evidence';
  return xs.reduce((lo, x) => (LEVEL[x] < LEVEL[lo] ? x : lo));
}

/** §5.4 action priority from impact × feasibility (each high or low). */
export function priorityFor(impact, feasibility) {
  if (impact === 'high') return feasibility === 'high' ? 'do_first' : 'strategic_bet';
  return feasibility === 'high' ? 'quick_win' : 'deprioritise';
}

const byDate = (key) => (a, b) => a[key].localeCompare(b[key]);

/**
 * Rating rounds per player (platform or outlet), oldest first. The latest round is the current one (§4.4).
 * With `asOf`, only rounds rated on or before that date count.
 */
export function rounds(rows, key, asOf) {
  const out = new Map();
  for (const r of rows ?? []) {
    if (asOf && r.rated_date > asOf) continue;
    if (!out.has(r[key])) out.set(r[key], []);
    out.get(r[key]).push(r);
  }
  for (const list of out.values()) list.sort(byDate('rated_date'));
  return out;
}

/** Current verdict board: one entry per platform, with the previous round and a check of the stored verdict. */
export function verdictBoard(verdicts, asOf) {
  const rs = rounds(verdicts, 'platform', asOf);
  return PLATFORMS.filter((p) => rs.has(p)).map((platform) => {
    const list = rs.get(platform);
    const current = list.at(-1);
    const previous = list.at(-2) ?? null;
    const computed = verdictFor(current.cooperation_value, current.competition_pressure);
    return { platform, current, previous, history: list, computed, mismatch: computed !== current.verdict };
  });
}

/** Current rival board: monitoring priority and response likelihood re-checked against the stored values. */
export function outletBoard(outlets, asOf) {
  const rs = rounds(outlets, 'outlet', asOf);
  return ['ETtoday', ...RIVALS].filter((o) => rs.has(o)).map((outlet) => {
    const list = rs.get(outlet);
    const current = list.at(-1);
    const previous = list.at(-2) ?? null;
    if (outlet === 'ETtoday') return { outlet, current, previous, history: list, self: true, mismatch: false };
    const monitoring = monitoringFor(current.market_commonality, current.resource_similarity);
    const likelihood = likelihoodFor(current.awareness, current.motivation, current.capability);
    return {
      outlet, current, previous, history: list, monitoring, likelihood,
      mismatch: monitoring !== current.monitoring_priority || likelihood !== current.response_likelihood,
    };
  });
}

/**
 * §5.7 "Verdict status": ratings in effect at the end of the week against those in effect the day
 * before it starts (the last brief). Covers platform and rival-outlet ratings (§5.6: a moved rating
 * appears in the next weekly brief).
 */
export function ratingChanges(verdicts, outlets, { from, to }) {
  const out = [];
  const compare = (rows, key, fields) => {
    const before = rounds(rows, key, prevDay(from));
    for (const [player, list] of rounds(rows, key, to)) {
      const prev = before.get(player)?.at(-1);
      const cur = list.at(-1);
      if (!prev || prev === cur) continue;
      for (const f of fields) if (prev[f] !== cur[f]) out.push({ player, rating: f, from: prev[f], to: cur[f] });
    }
  };
  compare(verdicts, 'platform', PLATFORM_RATINGS);
  compare((outlets ?? []).filter((o) => o.outlet !== 'ETtoday'), 'outlet', OUTLET_RATINGS);
  return out;
}

export const prevDay = (iso) => new Date(Date.parse(iso) - 864e5).toISOString().slice(0, 10);
export const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

const isVerified = (r) => !!r.checked_by;

/**
 * §5.6 revisit triggers over a window { from, to } (the weekly run, §5.7 module 4).
 * Each result: { id, status: 'fired' | 'clear' | 'unavailable', hits: [{ player, ids }] },
 * player null when the trigger applies to all players.
 */
export function evaluateTriggers(data, { from, to }) {
  const inWin = (d) => d >= from && d <= to;
  const result = (id, hits) => ({ id, status: hits.length ? 'fired' : 'clear', hits });
  const group = (rows, playerOf, idOf) => {
    const m = new Map();
    for (const r of rows) {
      const p = playerOf(r);
      if (!m.has(p)) m.set(p, []);
      m.get(p).push(idOf(r));
    }
    return [...m].map(([player, ids]) => ({ player, ids }));
  };
  const out = [];
  const events = data.events ? data.events.filter((e) => isVerified(e) && inWin(e.event_date)) : null;
  const byId = new Map((data.events ?? []).map((e) => [e.event_id, e]));

  if (!events) {
    out.push(...['platform_move', 'rival_move', 'rules'].map((id) => ({ id, status: 'unavailable', hits: [] })));
  } else {
    // A platform makes a verified move of High or Moderate relevance.
    out.push(result('platform_move', group(
      events.filter((e) => PLATFORMS.includes(e.actor) && (e.relevance === 'high' || e.relevance === 'moderate')),
      (e) => e.actor, (e) => e.event_id,
    )));
    // A rival makes a High-relevance move, forms an alliance, or answers an ETtoday move.
    out.push(result('rival_move', group(
      events.filter((e) => RIVALS.includes(e.actor) && (
        e.relevance === 'high' || e.action_type === 'alliance_partnership' || byId.get(e.responds_to)?.actor === 'ETtoday')),
      (e) => e.actor, (e) => e.event_id,
    )));
    // The government or a regulator changes a rule. Rules-lever cards reopen for all platforms.
    out.push(result('rules', group(
      events.filter((e) => e.actor === 'Government' && e.action_type === 'rules_policy'),
      () => null, (e) => e.event_id,
    )));
  }

  // New data arrives: an annual figure (Reuters Institute, NCC survey, EMI annual report: period YYYY) is verified
  // inside the window. Weekly API figures such as YouTube statistics are routine updates, not new data.
  if (data.figures) {
    out.push(result('new_data', group(
      data.figures.filter((f) => isVerified(f) && /^\d{4}$/.test(String(f.period)) && f.checked_date && inWin(f.checked_date)),
      () => null, (f) => f.figure_id,
    )));
  } else out.push({ id: 'new_data', status: 'unavailable', hits: [] });

  return out;
}

/** The fired triggers as watch_briefs.json `triggers_fired` records. */
export const firedTriggers = (results) => results.filter((r) => r.status === 'fired')
  .flatMap((r) => r.hits.map((h) => ({ trigger: r.id, player: h.player, detail: h.ids.join(', ') })));

/** §4.1 response status: for each move, the verified moves that answer it, with the days taken. */
export function responsesTo(events) {
  const m = new Map();
  for (const e of events ?? []) {
    if (!e.responds_to) continue;
    if (!m.has(e.responds_to)) m.set(e.responds_to, []);
    m.get(e.responds_to).push(e);
  }
  return m;
}

/** Stored lag_days that disagree with the day difference to the move answered. */
export function lagMismatches(events) {
  const byId = new Map((events ?? []).map((e) => [e.event_id, e]));
  return (events ?? []).filter((e) => {
    const src = e.responds_to && byId.get(e.responds_to);
    if (!src) return e.lag_days != null;
    return e.lag_days !== daysBetween(src.event_date, e.event_date);
  }).map((e) => e.event_id);
}

/** §4.1 activity: verified moves per calendar quarter for one actor. */
export function activityByQuarter(events, actor) {
  const m = new Map();
  for (const e of events ?? []) {
    if (e.actor !== actor || !isVerified(e)) continue;
    const q = `${e.event_date.slice(0, 4)}-Q${Math.ceil(Number(e.event_date.slice(5, 7)) / 3)}`;
    m.set(q, (m.get(q) ?? 0) + 1);
  }
  return m;
}

/**
 * The verdict that governs a platform's move: the latest round rated on or before the move's date or, when
 * every round was rated after it, the first round on record (a draft verdict still applies to earlier moves).
 */
function verdictOn(verdicts, platform, date) {
  const list = rounds(verdicts, 'platform').get(platform);
  return list && (list.filter((r) => r.rated_date <= date).at(-1) ?? list[0]).verdict;
}

/**
 * §5.3 rule order check for a stored response: a move by a platform rated Partner or Both, once it is
 * not a Monitor case, must be answered by Cooperate or adapt, not by a fast or selective response.
 * Returns true when the stored response breaks that rule.
 */
export function breaksResponseRule(event, response, verdicts) {
  if (!event || !PLATFORMS.includes(event.actor)) return false;
  const v = verdictOn(verdicts, event.actor, event.event_date);
  return (v === 'partner' || v === 'both') && (response === 'respond_fast' || response === 'respond_selectively');
}

/**
 * §5.3 suggested response to a platform or rival move, for moves no weekly brief has assessed yet.
 * The AMC reading on ETtoday is not stored per move, so the move's relevance stands in for awareness and
 * motivation (rules 1, 3, 4), and capability is taken as not Low. Rules run in PRD order; the first that fits sets the response.
 * A platform that has a verdict follows it: Partner or Both gives Cooperate or adapt (rule 2). Any other verdict
 * gives no suggestion, because rules 3 and 4 need ETtoday's motivation, which relevance cannot stand in for there.
 * Returns null for moves the rules do not cover (ETtoday's own, government, reference outlets, others).
 */
export function suggestedResponse(event, verdicts) {
  if (!event || !(PLATFORMS.includes(event.actor) || RIVALS.includes(event.actor))) return null;
  if (event.relevance === 'low') return 'monitor';
  if (PLATFORMS.includes(event.actor)) {
    const v = verdictOn(verdicts, event.actor, event.event_date);
    if (v) return v === 'partner' || v === 'both' ? 'cooperate_adapt' : null;
  }
  return event.relevance === 'high' ? 'respond_fast' : 'respond_selectively';
}

/**
 * §5.3 last rule: before ETtoday moves, the AMC reading is run on each rival. The rivals rated most likely
 * to respond (as of the move's date) are its most likely responders; Insufficient evidence never counts.
 */
export function likelyResponders(outlets, asOf) {
  const rivals = outletBoard(outlets ?? [], asOf).filter((o) => !o.self && LEVEL[o.current.response_likelihood]);
  const top = Math.max(0, ...rivals.map((o) => LEVEL[o.current.response_likelihood]));
  return rivals.filter((o) => LEVEL[o.current.response_likelihood] === top)
    .map((o) => ({ outlet: o.outlet, likelihood: o.current.response_likelihood }));
}

/**
 * Checks an action card against the rules: the priority must follow impact × feasibility (§5.4), the
 * card's verdict must match the platform's current verdict, and no card may rest on a verdict of
 * Insufficient evidence (§5.1). Returns a list of issue codes.
 */
export function cardIssues(rec, board) {
  const issues = [];
  if (priorityFor(rec.impact, rec.feasibility) !== rec.priority) issues.push('priority');
  const p = board.find((b) => b.platform === rec.player);
  if (p) {
    if (p.current.verdict === 'none') issues.push('insufficient');
    else if (rec.verdict !== p.current.verdict) issues.push('verdict');
  }
  return issues;
}

/**
 * What-if: the board with one platform's two ratings replaced and its verdict re-derived by the §2.3 rule.
 * Used only to show a scenario; stored ratings are never changed.
 */
export function scenarioBoard(board, scenario) {
  if (!scenario) return null;
  const { platform, cooperation_value, competition_pressure } = scenario;
  return board.map((p) => (p.platform !== platform ? p : {
    ...p, current: { ...p.current, cooperation_value, competition_pressure, verdict: verdictFor(cooperation_value, competition_pressure) },
  }));
}

/** A card the scenario would reopen: its verdict would stop matching (or rest on no verdict) where it does not today. */
export function reopenedByScenario(rec, board, scenario) {
  if (!scenario) return false;
  const now = cardIssues(rec, board);
  return cardIssues(rec, scenario).some((c) => (c === 'verdict' || c === 'insufficient') && !now.includes(c));
}

const PRIORITY_RANK = Object.fromEntries(PRIORITIES.map((p, i) => [p, i]));
export const MAX_PER_HORIZON = 3;

/** §5.4: the brief shows approved cards only, ranked by priority, at most three per horizon. */
export function topActionsByHorizon(recs) {
  const approved = (recs ?? []).filter((r) => r.status === 'approved');
  return Object.fromEntries(HORIZONS.map((h) => [h, approved
    .filter((r) => r.horizon === h)
    .sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || a.rec_id.localeCompare(b.rec_id))
    .slice(0, MAX_PER_HORIZON)]));
}

/** Stored vs computed records compared by key: what the stored list lacks, and what it has that the check does not. */
export function diffRecords(stored, computed, keyOf) {
  const s = new Set(stored.map(keyOf));
  const c = new Set(computed.map(keyOf));
  return { missing: [...c].filter((k) => !s.has(k)), extra: [...s].filter((k) => !c.has(k)) };
}
