"""PRD v3 decision rules, ported from dashboard/src/lib/model.js (the functions the server re-checks).

Pure functions. The JS file stays the site's copy; tests/test_rules.py pins both to the same answers.
"""
import re
from datetime import date, timedelta

PLATFORMS = ["Google", "Meta", "LINE", "YouTube"]
RIVALS = ["NOWnews", "TVBS", "SETN"]
REFERENCE = ["Yahoo News", "UDN", "LTN", "CNA", "EBC"]
ACTORS = ["ETtoday", *PLATFORMS, *RIVALS, *REFERENCE, "Government", "Other"]

RATINGS = ["high", "moderate", "low", "insufficient_evidence"]
VERDICTS = ["partner", "both", "rival", "low_priority", "none"]
MONITORING = ["priority", "differentiation", "potential", "routine"]
ACTION_TYPES = [
    "new_product_service", "ai_technology", "marketing_promotion", "alliance_partnership",
    "investment_acquisition", "organisation_staffing", "rules_policy",
]
SIGNALS = ["cooperation", "competition", "both", "neutral"]
RELEVANCE = ["high", "moderate", "low"]
RESPONSES = ["monitor", "cooperate_adapt", "respond_fast", "respond_selectively"]
PRIORITIES = ["do_first", "strategic_bet", "quick_win", "deprioritise"]
HORIZONS = ["now", "next", "later"]
TRIGGERS = ["platform_move", "rival_move", "rules", "new_data"]

LEVEL = {"low": 1, "moderate": 2, "high": 3}


def verdict_for(coop, comp):
    """§2.3 platform verdict from cooperation value and competition pressure."""
    if coop not in LEVEL or comp not in LEVEL:
        return "none"
    if LEVEL[coop] > LEVEL[comp]:
        return "partner"
    if LEVEL[comp] > LEVEL[coop]:
        return "rival"
    return "low_priority" if coop == "low" else "both"


def monitoring_for(mc, rs):
    """§2.3 rival monitoring priority. Moderate reads as High; Insufficient evidence gives None."""
    if mc not in LEVEL or rs not in LEVEL:
        return None
    hi = lambda r: LEVEL[r] >= 2  # noqa: E731
    if hi(mc):
        return "priority" if hi(rs) else "differentiation"
    return "potential" if hi(rs) else "routine"


def priority_for(impact, feasibility):
    """§5.4 action priority from impact x feasibility."""
    if impact == "high":
        return "do_first" if feasibility == "high" else "strategic_bet"
    return "quick_win" if feasibility == "high" else "deprioritise"


def current_verdicts(verdicts):
    """The latest round per platform (by rated_date)."""
    latest = {}
    for r in verdicts or []:
        cur = latest.get(r["platform"])
        if cur is None or r["rated_date"] >= cur["rated_date"]:
            latest[r["platform"]] = r
    return latest


def card_issues(rec, verdicts):
    """§5.4/§5.5 checks on one action card; returns issue codes like model.js cardIssues."""
    issues = []
    if priority_for(rec.get("impact"), rec.get("feasibility")) != rec.get("priority"):
        issues.append("priority")
    cur = current_verdicts(verdicts).get(rec.get("player"))
    if cur:
        if cur["verdict"] == "none":
            issues.append("insufficient")
        elif rec.get("verdict") != cur["verdict"]:
            issues.append("verdict")
    return issues


# ---- The weekly brief's rule-based parts (same rules as model.js) ---------------------------------------------

PLATFORM_RATINGS = ["cooperation_value", "competition_pressure"]
OUTLET_RATINGS = ["market_commonality", "resource_similarity"]


def rounds(rows, key, as_of=None):
    """Rating rounds per player, oldest first; with as_of only rounds rated on or before that date (model.js rounds)."""
    out = {}
    for r in rows or []:
        if as_of and r["rated_date"] > as_of:
            continue
        out.setdefault(r[key], []).append(r)
    for lst in out.values():
        lst.sort(key=lambda r: r["rated_date"])
    return out


def _verdict_on(verdicts, platform, date):
    lst = rounds(verdicts, "platform").get(platform)
    if not lst:
        return None
    before = [r for r in lst if r["rated_date"] <= date]
    return (before[-1] if before else lst[0])["verdict"]


def suggested_response(event, verdicts):
    """§2.3 response to a platform or rival move (model.js suggestedResponse): 1 relevance Low = monitor; 2 a platform
    rated Partner or Both = cooperate_adapt; 3 relevance High = respond_fast; 4 Moderate = respond_selectively.
    None for a platform with verdict none and for moves the rules do not cover."""
    if event.get("actor") not in PLATFORMS + RIVALS:
        return None
    if event.get("relevance") == "low":
        return "monitor"
    if event["actor"] in PLATFORMS:
        v = _verdict_on(verdicts, event["actor"], event["event_date"])
        if v in ("partner", "both"):
            return "cooperate_adapt"
        if v == "none":
            return None
    return "respond_fast" if event.get("relevance") == "high" else "respond_selectively"


def _prev_day(iso):
    return (date.fromisoformat(iso) - timedelta(days=1)).isoformat()


def rating_changes(verdicts, outlets, frm, to):
    """Ratings that moved inside the window, against the last round before it (model.js ratingChanges)."""
    out = []

    def compare(rows, key, fields):
        before = rounds(rows, key, _prev_day(frm))
        for player, lst in rounds(rows, key, to).items():
            prev, cur = (before.get(player) or [None])[-1], lst[-1]
            if prev is None or prev is cur:
                continue
            out.extend({"player": player, "rating": f, "from": prev[f], "to": cur[f]} for f in fields if prev[f] != cur[f])

    compare(verdicts, "platform", PLATFORM_RATINGS)
    compare([o for o in outlets or [] if o.get("outlet") != "ETtoday"], "outlet", OUTLET_RATINGS)
    return out


def fired_triggers(events, figures, frm, to):
    """§5.6 revisit triggers that fired inside the window, as watch_briefs.json triggers_fired records
    (model.js evaluateTriggers + firedTriggers)."""
    in_win = lambda d: bool(d) and frm <= d <= to  # noqa: E731
    by_id = {e["event_id"]: e for e in events or []}
    evs = [e for e in events or [] if e.get("checked_by") and in_win(e.get("event_date"))]
    out = []

    def fire(trigger, rows, player_of, id_of):
        groups = {}
        for r in rows:
            groups.setdefault(player_of(r), []).append(id_of(r))
        out.extend({"trigger": trigger, "player": p, "detail": ", ".join(ids)} for p, ids in groups.items())

    fire("platform_move", [e for e in evs if e["actor"] in PLATFORMS and e.get("relevance") in ("high", "moderate")],
         lambda e: e["actor"], lambda e: e["event_id"])
    fire("rival_move", [e for e in evs if e["actor"] in RIVALS and (
        e.get("relevance") == "high" or e.get("action_type") == "alliance_partnership"
        or (by_id.get(e.get("responds_to")) or {}).get("actor") == "ETtoday")], lambda e: e["actor"], lambda e: e["event_id"])
    fire("rules", [e for e in evs if e["actor"] == "Government" and e.get("action_type") == "rules_policy"],
         lambda e: None, lambda e: e["event_id"])
    fire("new_data", [f for f in figures or [] if f.get("checked_by") and re.fullmatch(r"\d{4}", str(f.get("period")))
                      and in_win(f.get("checked_date"))], lambda f: None, lambda f: f["figure_id"])
    return out
