"""PRD v3 decision rules, ported from dashboard/src/lib/model.js (the functions the server re-checks).

Pure functions. The JS file stays the site's copy; tests/test_rules.py pins both to the same answers.
"""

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
LEVERS = ["players", "added_value", "rules", "tactics", "scope"]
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


def likelihood_for(awareness, motivation, capability):
    """§4.1 AMC: a response is only as likely as the lowest of the three."""
    xs = [awareness, motivation, capability]
    if any(x not in LEVEL for x in xs):
        return "insufficient_evidence"
    lo = xs[0]
    for x in xs[1:]:
        if LEVEL[x] < LEVEL[lo]:
            lo = x
    return lo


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
