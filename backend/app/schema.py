"""Schema checks for every data file, ported from dashboard/src/lib/schema.js.

A record the site would reject never reaches the database: every write validates the whole file first.
"""
import math
import re

from .model import (ACTION_TYPES, ACTORS, HORIZONS, LEVERS, MONITORING, PLATFORMS, PRIORITIES, RATINGS,
                    RELEVANCE, RESPONSES, RIVALS, SIGNALS, TRIGGERS, VERDICTS)


class SchemaError(ValueError):
    pass


DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
is_str = lambda v: isinstance(v, str)  # noqa: E731
is_date = lambda v: is_str(v) and bool(DATE.match(v))  # noqa: E731
is_str_or_none = lambda v: v is None or is_str(v)  # noqa: E731
is_url = lambda v: is_str(v) and bool(re.match(r"^https?://\S+$", v))  # noqa: E731
is_int = lambda v: isinstance(v, int) and not isinstance(v, bool)  # noqa: E731
is_num = lambda v: isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)  # noqa: E731


def one_of(options):
    return lambda v: v in options


def or_none(ok):
    return lambda v: v is None or ok(v)


def optional(ok):
    return lambda v: v is None or ok(v)


def is_list(ok):
    return lambda v: isinstance(v, list) and all(ok(x) for x in v)


rating = one_of(RATINGS)
rating_or_none = or_none(rating)
STATUSES = ["draft", "approved", "rejected"]
PROFILE_DIMS = ["audience_brand", "content", "channels", "technology", "finances_partners"]


def profile_cell(c):
    return isinstance(c, dict) and is_str(c.get("en")) and is_str(c.get("zh")) and is_list(is_str)(c.get("ids"))


def _schema(fields, label, key):
    def check(rows):
        if not isinstance(rows, list):
            raise SchemaError("expected a list of records")
        seen = set()
        for i, r in enumerate(rows):
            if not isinstance(r, dict):
                raise SchemaError(f"record {i + 1}: not an object")
            for f, ok in fields.items():
                if not ok(r.get(f)):
                    name = label(r)
                    raise SchemaError(f"record {i + 1}{f' ({name})' if name else ''}: invalid {f}")
            k = key(r)
            if k in seen:
                raise SchemaError(f"duplicate record {k}")
            seen.add(k)
        return rows
    return check


VALIDATORS = {
    "events.json": _schema({
        "event_id": lambda v: is_str(v) and bool(re.match(r"^EV-\d{8}-\d{3}$", v)),
        "event_date": is_date,
        "actor": one_of(ACTORS),
        "target": lambda v: v == "market" or v in ACTORS,
        "action_type": one_of(ACTION_TYPES),
        "signal": one_of(SIGNALS),
        "relevance": one_of(RELEVANCE),
        "responds_to": is_str_or_none,
        "lag_days": lambda v: v is None or is_int(v),
        "summary_en": is_str, "summary_zh": is_str,
        "source_url": is_url,
        "checked_by": optional(is_str),
    }, lambda r: r.get("event_id"), lambda r: r.get("event_id")),

    "figures.csv": _schema({
        "figure_id": lambda v: is_str(v) and bool(re.match(r"^FIG-\d{4}$", v)),
        "subject": is_str, "metric": is_str,
        "period": lambda v: bool(re.match(r"^\d{4}(-\d{2}){0,2}$", str(v))),
        "value": is_num,
        "unit": one_of(["pct", "count", "rating", "ntd_m"]),
        "source_name": is_str, "source_url": is_url,
        "checked_by": optional(is_str),
    }, lambda r: r.get("figure_id"), lambda r: r.get("figure_id")),

    "verdicts.json": _schema({
        "platform": one_of(PLATFORMS),
        "cooperation_value": rating, "competition_pressure": rating,
        "verdict": one_of(VERDICTS),
        "reason_en": is_str, "reason_zh": is_str,
        "evidence_ids": is_list(is_str),
        "rated_date": is_date,
        "status": optional(one_of(STATUSES)), "rated_by": optional(is_str),
    }, lambda r: r.get("platform"), lambda r: f"{r.get('platform')} {r.get('rated_date')}"),

    "outlets.json": _schema({
        "outlet": one_of(["ETtoday", *RIVALS]),
        "market_commonality": rating_or_none, "resource_similarity": rating_or_none,
        "monitoring_priority": or_none(one_of(MONITORING)),
        "awareness": rating_or_none, "motivation": rating_or_none, "capability": rating_or_none,
        "response_likelihood": rating_or_none,
        "profile": lambda p: isinstance(p, dict) and all(profile_cell(p.get(d)) for d in PROFILE_DIMS),
        "evidence_ids": is_list(is_str),
        "rated_date": is_date,
        "status": optional(one_of(STATUSES)), "rated_by": optional(is_str),
    }, lambda r: r.get("outlet"), lambda r: f"{r.get('outlet')} {r.get('rated_date')}"),

    "recommendations.json": _schema({
        "rec_id": lambda v: is_str(v) and bool(re.match(r"^REC-\d{3}$", v)),
        "player": one_of([*PLATFORMS, *RIVALS, "all"]),
        "verdict": or_none(one_of(["partner", "rival", "both"])),
        "lever": one_of(LEVERS),
        **{f: is_str for f in ["action_en", "action_zh", "rationale_en", "rationale_zh", "goal_en", "goal_zh",
                               "owner_role_en", "owner_role_zh"]},
        "evidence_ids": is_list(is_str),
        "impact": one_of(["high", "low"]), "feasibility": one_of(["high", "low"]), "priority": one_of(PRIORITIES),
        "horizon": one_of(HORIZONS),
        "revisit_trigger": one_of(TRIGGERS),
        "status": one_of(STATUSES), "approved_by": is_str_or_none,
    }, lambda r: r.get("rec_id"), lambda r: r.get("rec_id")),

    "watch_briefs.json": _schema({
        "week": lambda v: is_str(v) and bool(re.match(r"^\d{4}-W\d{2}$", v)),
        "period_start": is_date, "period_end": is_date, "run_date": is_date,
        "headline_en": is_str_or_none, "headline_zh": is_str_or_none,
        "moves": is_list(lambda m: isinstance(m, dict) and is_str(m.get("event_id"))
                         and m.get("response") in RESPONSES and is_list(is_str)(m.get("rec_ids"))),
        "rating_changes": is_list(lambda c: isinstance(c, dict) and is_str(c.get("player")) and is_str(c.get("rating"))
                                  and rating(c.get("from")) and rating(c.get("to"))),
        "triggers_fired": is_list(lambda t: isinstance(t, dict) and t.get("trigger") in TRIGGERS
                                  and is_str_or_none(t.get("player")) and is_str_or_none(t.get("detail"))),
        "watch_next": is_list(lambda w: isinstance(w, dict) and is_date(w.get("date"))
                              and is_str(w.get("label_en")) and is_str(w.get("label_zh"))),
        "status": one_of(STATUSES), "approved_by": is_str_or_none,
    }, lambda r: r.get("week"), lambda r: r.get("week")),
}
