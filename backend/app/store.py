"""The data store: SQL (SQLite or Cloudflare D1, see db.py). Records are JSON text, one row per record of a site file.

Every write goes through `WRITE_LOCK`: one writer at a time, so a decision, an agent revision and an inbox apply never
read-modify-write the same record at once (the API runs as one process). The site's files are rendered from here.
"""
import asyncio
import csv
import hashlib
import io
import json
from datetime import datetime, timezone

from . import db as dbmod
from .rules import KINDS, headline_from_briefs, taipei_today
from .schema import VALIDATORS

WRITE_LOCK = asyncio.Lock()

# Site file -> record key. The order is the manifest's.
FILES = {
    "events.json": lambda r: r["event_id"],
    "figures.csv": lambda r: r["figure_id"],
    "verdicts.json": KINDS["verdict"]["key"],
    "outlets.json": KINDS["outlet"]["key"],
    "recommendations.json": KINDS["rec"]["key"],
    "watch_briefs.json": KINDS["brief"]["key"],
}
FIGURE_COLUMNS = ["figure_id", "subject", "metric", "detail", "period", "value", "unit",
                  "source_name", "source_url", "source_tier", "checked_by", "checked_date"]
EVENT_COLUMNS = ["event_id", "event_date", "actor", "target", "action_type", "signal", "relevance", "responds_to",
                 "summary_zh", "summary_en", "source_name", "source_url", "source_tier", "checked_by", "checked_date"]
REVIEWER = "Peter"  # signs verified rows (PRD: apply-review)

db = None  # a db.Database
dumps_compact = lambda v: json.dumps(v, ensure_ascii=False)  # noqa: E731


async def connect(database=None):
    global db
    db = database or dbmod.connect()
    await db.setup()
    return db


async def close():
    if db is not None:
        await db.close()


def now_iso():
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


# ---- Site records --------------------------------------------------------------------------------------------

async def read_file(name):
    """The records of one site file, in file order."""
    rows = await db.query("SELECT data FROM records WHERE file = ? ORDER BY seq", (name,))
    return [json.loads(r["data"]) for r in rows]


async def replace_record(name, key, record):
    """Writes one record over its stored copy (same key, same position). Caller holds WRITE_LOCK."""
    new_key = FILES[name](record)
    if new_key != key:
        raise ValueError("a record's key cannot change")
    rows = await db.query("UPDATE records SET data = ? WHERE file = ? AND key = ? RETURNING key", (dumps_compact(record), name, key))
    if not rows:
        raise KeyError(key)


async def append_records(name, records):
    """Adds new records at the end of a file. Caller holds WRITE_LOCK and has validated the whole file."""
    if not records:
        return
    last = await db.query("SELECT COALESCE(MAX(seq), -1) AS seq FROM records WHERE file = ?", (name,))
    seq = last[0]["seq"] + 1
    await db.batch([("INSERT INTO records (file, key, seq, data) VALUES (?, ?, ?, ?)",
                     (name, FILES[name](r), seq + i, dumps_compact(r))) for i, r in enumerate(records)])


def replace_file_statements(name, rows):
    """Statements that load a whole file (the one-time import). Validates first: nothing the site would reject."""
    VALIDATORS[name](rows)
    return [("DELETE FROM records WHERE file = ?", (name,))] + [
        ("INSERT INTO records (file, key, seq, data) VALUES (?, ?, ?, ?)", (name, FILES[name](r), i, dumps_compact(r)))
        for i, r in enumerate(rows)]


async def count_records():
    return (await db.query("SELECT COUNT(*) AS n FROM records"))[0]["n"]


# ---- Rendering the site's files ------------------------------------------------------------------------------

def dumps(data):
    """JSON as the site's files are written: two-space indent, UTF-8, trailing newline."""
    return json.dumps(data, ensure_ascii=False, indent=2) + "\n"


def figures_csv(rows):
    out = io.StringIO()
    w = csv.writer(out, lineterminator="\n")
    w.writerow(FIGURE_COLUMNS)
    for r in rows:
        w.writerow(["" if r.get(c) is None else r.get(c) for c in FIGURE_COLUMNS])
    return out.getvalue()


def render(name, rows):
    return figures_csv(rows) if name == "figures.csv" else dumps(rows)


async def export_file(name):
    """The text of one site file, as published."""
    if name == "manifest.json":
        return dumps(await manifest())
    if name == "decisions.json":
        return dumps(await decisions_public())
    return render(name, await read_file(name))


async def manifest():
    """Rows and checksum of every data file plus the headline from the latest brief (as lib.mjs rebuildManifest)."""
    meta = await get_meta("manifest") or {}
    files, briefs = [], []
    for name in FILES:
        rows = await read_file(name)
        briefs = rows if name == "watch_briefs.json" else briefs
        text = render(name, rows)
        files.append({"name": name, "rows": len(rows), "checksum": hashlib.sha256(text.encode()).hexdigest()[:16]})
    run_date = meta.get("run_date") or taipei_today()
    return {
        "version": f"{run_date.replace('-', '.')}-real",
        "run_date": run_date,
        "sample": False,
        **headline_from_briefs(briefs),
        "coverage": meta.get("coverage", {}),
        "files": files,
        "checked_by": REVIEWER if any(f["rows"] for f in files) else None,
    }


PUBLISHED_FILES = [*FILES, "manifest.json", "decisions.json"]


# ---- Decisions history ---------------------------------------------------------------------------------------

async def log_decision(reviewer, item, decision, note="", job=None):
    """Every decision and agent revision. The note stays here: the published history leaves it out."""
    await db.query("INSERT INTO decisions (time, reviewer, item, decision, note, job) VALUES (?, ?, ?, ?, ?, ?)",
                   (now_iso(), reviewer, item, decision, note or "", job))


async def decisions_public():
    rows = await db.query("SELECT time, reviewer, item, decision, job FROM decisions ORDER BY time, id")
    return {"generated": now_iso(), "complete": False, "rows": rows, "dropped": 0}


# ---- Settings, users, logs -----------------------------------------------------------------------------------

async def get_meta(key):
    rows = await db.query("SELECT data FROM meta WHERE key = ?", (key,))
    return json.loads(rows[0]["data"]) if rows else None


async def set_meta(key, value):
    await db.query("INSERT INTO meta (key, data) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET data = excluded.data",
                   (key, dumps_compact(value)))


async def set_run_date(day):
    meta = await get_meta("manifest") or {}
    await set_meta("manifest", {**meta, "run_date": day})


async def user_hash(name):
    rows = await db.query("SELECT hash FROM users WHERE name = ?", (name,))
    return rows[0]["hash"] if rows else None


def set_user_statement(name, hashed):
    return ("INSERT INTO users (name, hash) VALUES (?, ?) ON CONFLICT (name) DO UPDATE SET hash = excluded.hash", (name, hashed))


async def add_logs(kind, rows):
    if rows:
        await db.batch([("INSERT INTO logs (kind, data) VALUES (?, ?)", (kind, dumps_compact(r))) for r in rows])


# ---- The H2 inbox: staged events and figures -----------------------------------------------------------------

REVIEW_COLUMNS = ["ok", "note", "fix_actor", "fix_signal", "fix_relevance", "fix_responds_to"]
NUMERIC = {"value", "source_tier"}


def typed_figure(r):
    """A figures.csv row as the site reads it (Papa dynamicTyping): numbers as numbers, empty cells as null."""
    out = {}
    for k, v in r.items():
        v = (v or "").strip() if isinstance(v, str) or v is None else v
        if v == "":
            out[k] = None
        elif k in NUMERIC and isinstance(v, str):
            out[k] = int(v) if v.lstrip("-").isdigit() else float(v)
        else:
            out[k] = v
    return out


def staged_event(e, cand=None, review=None):
    """A staged event as the inbox keeps it: the collector's row, its title and excerpt, and the reviewer's columns."""
    cand, review = cand or {}, review or {}
    return {**{k: (v or "") for k, v in e.items()}, "title": cand.get("title"), "excerpt": cand.get("excerpt"),
            "submitted_by": cand.get("submitted_by"), **{k: review.get(k, "") for k in REVIEW_COLUMNS}}


def staged_figure(f, review=None):
    review = review or {}
    return {**typed_figure(f), **{k: review.get(k, "") for k in REVIEW_COLUMNS}}


async def staged(kind):
    """kind 'event' or 'figure'."""
    return [json.loads(r["data"]) for r in await db.query("SELECT data FROM staging WHERE kind = ?", (kind,))]


async def staged_one(kind, item):
    rows = await db.query("SELECT data FROM staging WHERE kind = ? AND id = ?", (kind, item))
    return json.loads(rows[0]["data"]) if rows else None


def put_staged_statement(kind, item, data):
    return ("INSERT INTO staging (kind, id, data) VALUES (?, ?, ?) ON CONFLICT (kind, id) DO UPDATE SET data = excluded.data",
            (kind, item, dumps_compact(data)))


async def put_staged(kind, item, data):
    await db.query(*put_staged_statement(kind, item, data))


async def delete_staged(kind, item):
    await db.query("DELETE FROM staging WHERE kind = ? AND id = ?", (kind, item))


# ---- Jobs ----------------------------------------------------------------------------------------------------

async def add_job(job):
    await db.query("INSERT INTO jobs (id, created, status, type, item, data, log) VALUES (?, ?, ?, ?, ?, ?, '')",
                   (job["id"], job["created"], job["status"], job["type"], job.get("item"), dumps_compact(job)))


async def get_job(job_id, with_log=False):
    rows = await db.query("SELECT data, log FROM jobs WHERE id = ?", (job_id,))
    if not rows:
        return None
    job = json.loads(rows[0]["data"])
    return {**job, "log_text": rows[0]["log"]} if with_log else job


async def update_job(job_id, **fields):
    job = await get_job(job_id)
    job.update(fields)
    await db.query("UPDATE jobs SET status = ?, data = ? WHERE id = ?", (job["status"], dumps_compact(job), job_id))
    return job


async def append_job_log(job_id, text, cap):
    rows = await db.query("SELECT log FROM jobs WHERE id = ?", (job_id,))
    await db.query("UPDATE jobs SET log = ? WHERE id = ?", (((rows[0]["log"] if rows else "") + text)[-cap:], job_id))


async def list_jobs(limit=100):
    rows = await db.query("SELECT data, log FROM jobs ORDER BY created DESC, id DESC LIMIT ?", (limit,))
    return [{**json.loads(r["data"]), "log_text": r["log"]} for r in rows]


async def delete_job(job_id):
    await db.query("DELETE FROM jobs WHERE id = ?", (job_id,))


async def open_revision(item):
    rows = await db.query("SELECT 1 AS x FROM jobs WHERE type = 'revise' AND item = ? AND status IN ('queued', 'running') LIMIT 1", (item,))
    return bool(rows)


async def fail_running_jobs(message):
    for r in await db.query("SELECT id FROM jobs WHERE status = 'running'"):
        await update_job(r["id"], status="failed", message=message, finished=now_iso())


async def count_jobs():
    return (await db.query("SELECT COUNT(*) AS n FROM jobs"))[0]["n"]
