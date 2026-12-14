"""The review rules (PRD §3.4 H3/H4), ported from dashboard/src/lib/reviewRules.js.

What can be reviewed and what each decision does to a record. Pure: the callers load and save.
"""
import re
from datetime import date, datetime, timedelta, timezone

FULL_REVIEW = 2  # the two-member rule: an item is fully reviewed with two different members
REVIEWERS = ["Peter", "Adam", "Calista", "Bella", "Helena", "ShihminLo"]  # same list as dashboard/src/lib/reviewers.js


def taipei_today():
    return (datetime.now(timezone.utc) + timedelta(hours=8)).strftime("%Y-%m-%d")


def parse_approvals(raw):
    """REQUIRED_APPROVALS (1 or 2, default 2) from a raw setting; raises on anything else."""
    s = str(raw if raw is not None else "").strip() or str(FULL_REVIEW)
    if s not in {str(n) for n in range(1, FULL_REVIEW + 1)}:
        raise ValueError(f'REQUIRED_APPROVALS must be 1 or {FULL_REVIEW}, got "{s}"')
    return int(s)


# Each reviewable kind: the collection it lives in, how one record is named, and the agent that revises it.
KINDS = {
    "verdict": {"file": "verdicts.json", "key": lambda r: f"{r['platform']}:{r['rated_date']}", "agent": "research-synthesist"},
    "outlet": {"file": "outlets.json", "key": lambda r: f"{r['outlet']}:{r['rated_date']}", "agent": "research-synthesist"},
    "rec": {"file": "recommendations.json", "key": lambda r: r["rec_id"], "agent": "business-strategist"},
    "brief": {"file": "watch_briefs.json", "key": lambda r: r["week"], "agent": "business-strategist"},
}


class ReviewError(Exception):
    """A refusal the API answers with: an HTTP status and a code from dashboard/src/lib/reviewErrors.js."""

    def __init__(self, message, status=400, code="bad_request"):
        super().__init__(message)
        self.message, self.status, self.code = message, status, code


def parse_id(item_id):
    m = re.match(r"^([a-z]+):(.+)$", str(item_id or ""))
    if not m or m.group(1) not in KINDS:
        raise ReviewError(f'Unknown item "{item_id}"', 400, "unknown_item")
    return m.group(1), m.group(2)


def item_id(kind, record):
    return f"{kind}:{KINDS[kind]['key'](record)}"


def find_record(item, rows):
    kind, key = parse_id(item)
    spec = KINDS[kind]
    for r in rows or []:
        if spec["key"](r) == key:
            return kind, r
    raise ReviewError(f"{item} not found", 404, "item_missing")


def review_state(record):
    by = record.get("approved_by")
    approvals = record.get("approvals")
    if approvals is None:
        approvals = re.split(r",\s*", by) if by else []
    return record.get("status") or "draft", list(approvals)


def clear_approvals(record):
    record["approvals"] = []
    record["approved_by"] = None
    record.pop("approved_date", None)
    return record


def apply_decision(record, reviewer, action, note, required=FULL_REVIEW, revision_pending=False):
    """Applies one decision to a record in place. Returns the change request for "request_changes", else None.

    revision_pending: a revise job for this item is queued or running (R1): approving now would be undone by it.
    """
    if reviewer not in REVIEWERS:
        raise ReviewError(f'"{reviewer}" is not a reviewer', 403, "not_reviewer")
    status, approvals = review_state(record)
    text = str(note or "").strip()

    if action == "approve":
        if status == "approved" and len(approvals) >= FULL_REVIEW:
            raise ReviewError("Already approved by two members", 409, "already_full")
        if status == "rejected":
            raise ReviewError("Rejected: request changes before approving again", 409, "rejected_needs_changes")
        if revision_pending:
            raise ReviewError("Changes were requested: wait for the agent revision, then review it", 409, "agent_pending")
        if reviewer in approvals:
            raise ReviewError(f"{reviewer} has already approved this item; a second, different member must approve",
                              409, "already_signed")
        nxt = [*approvals, reviewer]
        record["approvals"] = nxt
        if len(nxt) >= required:
            record["status"] = "approved"
            record["approved_by"] = ", ".join(nxt)
            record.setdefault("approved_date", taipei_today())  # a second sign-off keeps the approval date
            if record["approved_date"] is None:
                record["approved_date"] = taipei_today()
        else:
            record["status"] = "draft"
            record["approved_by"] = None
        record.pop("change_request", None)
        return None
    if action == "reject":
        if not text:
            raise ReviewError("A reason is required to reject", 400, "reason_required")
        clear_approvals(record)
        record["status"] = "rejected"
        record["rejected_reason"] = text
        record["rejected_by"] = reviewer
        return None
    if action == "request_changes":
        if not text:
            raise ReviewError("A note is required to request changes", 400, "note_required")
        clear_approvals(record)
        record["status"] = "draft"
        record.pop("rejected_reason", None)
        record.pop("rejected_by", None)
        record["change_request"] = {"by": reviewer, "note": text}
        return {"by": reviewer, "note": text}
    raise ReviewError(f'Unknown decision "{action}"')


def headline_week_due(today=None):
    """The ISO week the current headline must come from: the last full week (Monday to Sunday) before today, Taipei."""
    day = date.fromisoformat(today or taipei_today())
    return (day - timedelta(days=day.weekday() + 7)).strftime("%G-W%V")


def headline_from_briefs(briefs, today=None):
    """The Harbor headline: the latest non-rejected brief's headline, once that brief is approved (PRD §5.7) and only if
    it is the last full week's brief; an older week's headline is not shown, the site says "Awaiting approval"."""
    live = sorted((b for b in briefs if b.get("status") != "rejected"), key=lambda b: b["week"])
    latest = live[-1] if live else None
    ok = bool(latest and latest.get("status") == "approved" and latest.get("headline_en") and latest.get("headline_zh")
              and latest["week"] >= headline_week_due(today))
    return {
        "headline_en": latest["headline_en"] if ok else None,
        "headline_zh": latest["headline_zh"] if ok else None,
        "headline_status": "approved" if ok else "draft",
        "headline_approved_by": (latest.get("approved_by") if ok else None),
    }
