"""The ported rules give the same answers as the site's JavaScript (src/lib/model.js, reviewRules.js)."""
import pytest

from app.model import card_issues, likelihood_for, monitoring_for, priority_for, verdict_for
from app.rules import ReviewError, apply_decision, headline_from_briefs, parse_approvals


def test_verdict_for():
    assert verdict_for("high", "low") == "partner"
    assert verdict_for("low", "moderate") == "rival"
    assert verdict_for("moderate", "moderate") == "both"
    assert verdict_for("low", "low") == "low_priority"
    assert verdict_for("insufficient_evidence", "high") == "none"


def test_monitoring_and_likelihood():
    assert monitoring_for("moderate", "high") == "priority"
    assert monitoring_for("high", "low") == "differentiation"
    assert monitoring_for("low", "moderate") == "potential"
    assert monitoring_for("low", "low") == "routine"
    assert monitoring_for(None, "low") is None
    assert likelihood_for("high", "moderate", "high") == "moderate"
    assert likelihood_for("high", None, "high") == "insufficient_evidence"


def test_priority_and_cards():
    assert [priority_for(a, b) for a, b in [("high", "high"), ("high", "low"), ("low", "high"), ("low", "low")]] == \
        ["do_first", "strategic_bet", "quick_win", "deprioritise"]
    verdicts = [{"platform": "Google", "rated_date": "2026-01-01", "verdict": "rival"},
                {"platform": "Google", "rated_date": "2026-02-01", "verdict": "both"}]
    card = {"player": "Google", "verdict": "both", "impact": "high", "feasibility": "low", "priority": "strategic_bet"}
    assert card_issues(card, verdicts) == []
    assert card_issues({**card, "verdict": "rival", "priority": "do_first"}, verdicts) == ["priority", "verdict"]


def test_two_member_rule():
    r = {"status": "draft"}
    apply_decision(r, "Peter", "approve", "", required=2)
    assert r["status"] == "draft" and r["approvals"] == ["Peter"]
    with pytest.raises(ReviewError) as e:
        apply_decision(r, "Peter", "approve", "", required=2)
    assert e.value.code == "already_signed"
    apply_decision(r, "Professor", "approve", "", required=2)
    assert r["status"] == "approved" and r["approved_by"] == "Peter, Professor" and r["approved_date"]
    with pytest.raises(ReviewError) as e:
        apply_decision(r, "Adam", "approve", "", required=2)
    assert e.value.code == "already_full"


def test_reject_and_request_changes():
    r = {"status": "draft", "approvals": ["Peter"]}
    with pytest.raises(ReviewError):
        apply_decision(r, "Adam", "reject", "  ")
    apply_decision(r, "Adam", "reject", "weak sources")
    assert r["status"] == "rejected" and r["approvals"] == []
    with pytest.raises(ReviewError) as e:
        apply_decision(r, "Peter", "approve", "")
    assert e.value.code == "rejected_needs_changes"
    change = apply_decision(r, "Bella", "request_changes", "cite FIG-0001")
    assert change == {"by": "Bella", "note": "cite FIG-0001"} and r["status"] == "draft" and "rejected_reason" not in r
    with pytest.raises(ReviewError) as e:
        apply_decision(r, "Peter", "approve", "", revision_pending=True)
    assert e.value.code == "agent_pending"
    with pytest.raises(ReviewError) as e:
        apply_decision(r, "Mallory", "approve", "")
    assert e.value.code == "not_reviewer"


def test_settings_and_headline():
    assert parse_approvals(None) == 2 and parse_approvals("1") == 1
    with pytest.raises(ValueError):
        parse_approvals("3")
    briefs = [{"week": "2026-W48", "status": "approved", "headline_en": "a", "headline_zh": "甲", "approved_by": "Peter"},
              {"week": "2026-W49", "status": "rejected", "headline_en": "b", "headline_zh": "乙"}]
    assert headline_from_briefs(briefs)["headline_en"] == "a"
    briefs.append({"week": "2026-W50", "status": "draft", "headline_en": "c", "headline_zh": "丙"})
    assert headline_from_briefs(briefs)["headline_status"] == "draft"
