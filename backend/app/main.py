"""The review API: the control room's live backend. Same routes and answers as the local review server
(dashboard/scripts/review/server.mjs), so the room works against either; sign-in is a password per reviewer.

Reads are open (they are the same records the site publishes, without decision notes). Every write needs a token
from POST /api/session.
"""
import asyncio
import hmac
import logging
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import FastAPI, Header, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, PlainTextResponse, Response
from pydantic import BaseModel

from . import auth, config, jobs, store
from .publish import Publisher
from .rules import KINDS, REVIEWERS, ReviewError, apply_decision, find_record, parse_id

log = logging.getLogger("api")
DECISIONS = ["approve", "reject", "request_changes"]


class Session(BaseModel):
    reviewer: str = ""
    password: str = ""


class Decide(BaseModel):
    id: str
    action: str
    note: str = ""


class InboxSave(BaseModel):
    rows: list = []


class Manual(BaseModel):
    record: dict = {}


class Upload(BaseModel):
    folder: str
    name: str
    text: str


class Script(BaseModel):
    script: str


class FreshRun(BaseModel):
    agent: str


publisher = Publisher()
runner = jobs.Runner(on_change=publisher.mark_dirty)


async def weekly_if_due(now=None):
    """The scheduled runs (config.SCHEDULE), in order: the first that is due this week and has not run starts, once the
    one before it has ended. A run whose day has passed still starts later in the same week (a missed Monday catches up
    when the API is next awake). A run marked "waits for H2" starts only when no collected row is waiting for a person.
    Recorded in meta, so each runs once a week. Returns what happened. Called every minute while the API is up, and by
    the Worker's cron (which wakes it and keeps calling while a run is going)."""
    now = now or datetime.now(timezone(timedelta(hours=8)))
    passed = lambda day: day < now.weekday() or (day == now.weekday() and now.hour >= config.WEEKLY_HOUR)  # noqa: E731
    week = now.strftime("%G-W%V")
    sched = [(key, agent, h2) for key, day, agent, h2 in config.SCHEDULE if passed(day)]
    if not sched:
        return "not due"
    due = [(key, agent, h2) for key, agent, h2 in sched if ((await store.get_meta(key)) or {}).get("week") != week]
    if not due:
        return "already ran this week"
    if runner.running or runner.halted:
        return "busy"  # the minute loop tries again
    key, agent, h2 = due[0]
    if h2 and await jobs.inbox_rows():
        return "waiting for H2"  # starts once Peter has applied the checked rows
    try:
        job = await runner.start_or_drop(await runner.add_fresh(agent, "schedule"))
    except ReviewError as e:
        log.warning("%s run did not start: %s", agent, e.message)
        return e.message
    await store.set_meta(key, {"week": week, "started": store.now_iso()})
    return f"started {job['id']}"


async def weekly():
    while True:
        await asyncio.sleep(60)
        try:
            await weekly_if_due()
        except Exception:  # noqa: BLE001
            log.exception("weekly check failed")


@asynccontextmanager
async def lifespan(app):
    if not config.SESSION_SECRET:
        raise RuntimeError("SESSION_SECRET is not set")
    await store.connect()
    await runner.recover()
    publisher.start()
    tasks = [asyncio.create_task(weekly())] if config.WEEKLY_RUN else []
    yield
    for t in tasks:
        t.cancel()
    await publisher.stop()
    await store.close()


app = FastAPI(title="Review API", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(CORSMiddleware, allow_origins=config.ALLOWED_ORIGINS, allow_methods=["GET", "POST"],
                   allow_headers=["Authorization", "Content-Type"], max_age=600)


@app.exception_handler(ReviewError)
async def review_error(_req: Request, e: ReviewError):
    return JSONResponse({"ok": False, "error": e.message, "code": e.code}, status_code=e.status)


@app.exception_handler(Exception)
async def server_error(_req: Request, e: Exception):
    log.exception("server error")
    return JSONResponse({"ok": False, "error": "Server error", "code": "server_error"}, status_code=500)


NO_STORE = {"Cache-Control": "no-store"}


# ---- Reads ---------------------------------------------------------------------------------------------------

@app.get("/api/health")
async def health():
    try:
        await store.db.query("SELECT 1 AS ok")
    except Exception:  # noqa: BLE001
        return JSONResponse({"ok": False, "database": False}, status_code=503)
    return {"ok": True, "database": True, "running": runner.running, "halted": runner.halted,
            "publish": {"enabled": publisher.enabled, **publisher.last}}


@app.post("/internal/weekly")
async def weekly_cron(x_cron_key: Optional[str] = Header(default=None)):
    """The Worker's cron (Monday 09:00, 09:20, 09:40 Taipei). The Worker never forwards /internal/ from outside; the key is checked
    anyway. `pending` tells the cron to keep calling: a run is going, or one is still due today."""
    if not x_cron_key or not hmac.compare_digest(x_cron_key, config.SESSION_SECRET):
        raise ReviewError("Not found", 404, "not_found")
    msg = await weekly_if_due()
    return {"ok": True, "weekly": msg, "pending": bool(runner.running) or msg == "busy" and not runner.halted}


@app.get("/api/status")
async def status():
    return JSONResponse({"ok": True, "reviewers": REVIEWERS, "required": config.REQUIRED_APPROVALS,
                         "running": runner.running, "halted": runner.halted}, headers=NO_STORE)


@app.get("/api/data/{name}")
async def data(name: str):
    if name not in store.PUBLISHED_FILES:
        raise ReviewError("Not found", 404, "not_found")
    text = await store.export_file(name)
    kind = "text/csv" if name.endswith(".csv") else "application/json"
    return Response(text, media_type=f"{kind}; charset=utf-8", headers=NO_STORE)


@app.get("/api/jobs")
async def list_jobs():
    return JSONResponse({"jobs": await runner.list(), "running": runner.running, "halted": runner.halted}, headers=NO_STORE)


@app.get("/api/inbox")
async def inbox():
    return JSONResponse({"columns": ["kind", "id", "date", "who", "what", "detail", "source_name", "source_url",
                                     "source_tier", *jobs.REVIEWER_COLUMNS],
                         "rows": await jobs.inbox_rows()}, headers=NO_STORE)


# ---- Writes --------------------------------------------------------------------------------------------------

@app.post("/api/session")
async def session(body: Session, authorization: Optional[str] = Header(None)):
    """Signs in with a password (returns a token), or checks a token the browser already holds."""
    if body.password:
        token = await auth.login(body.reviewer, body.password)
        return {"ok": True, "reviewer": body.reviewer, "token": token}
    return {"ok": True, "reviewer": auth.require(authorization)}


@app.post("/api/decide")
async def decide(body: Decide, authorization: Optional[str] = Header(None)):
    reviewer = auth.require(authorization)
    if body.action not in DECISIONS:
        raise ReviewError(f'Unknown decision "{body.action}"', 400, "bad_request")
    kind, _ = parse_id(body.id)
    spec = KINDS[kind]
    async with store.WRITE_LOCK:
        rows = await store.read_file(spec["file"])
        _, record = find_record(body.id, rows)
        key = spec["key"](record)
        pending = await runner.revision_pending(body.id)
        change = apply_decision(record, reviewer, body.action, body.note, config.REQUIRED_APPROVALS, pending)
        await store.replace_record(spec["file"], key, record)
        await store.log_decision(reviewer, body.id, body.action, body.note)
    job = await runner.add_revision(body.id, kind, reviewer, change["note"]) if change else None
    publisher.mark_dirty()
    return {"ok": True, "id": body.id, "record": record, "job": job and jobs.public_job(job)}


@app.post("/api/jobs/{job_id}/run")
async def run_job(job_id: str, authorization: Optional[str] = Header(None)):
    auth.require(authorization)
    return {"job": await runner.run(job_id)}


@app.post("/api/inbox/save")
async def inbox_save(body: InboxSave, authorization: Optional[str] = Header(None)):
    auth.require(authorization)
    async with store.WRITE_LOCK:
        n = await jobs.save_inbox(body.rows)
    return {"ok": True, "rows": n}


@app.post("/api/inbox/manual")
async def inbox_manual(body: Manual, authorization: Optional[str] = Header(None)):
    reviewer = auth.require(authorization)
    async with store.WRITE_LOCK:
        out = await jobs.add_manual(body.record, reviewer)
    return {"ok": True, **out}


@app.post("/api/inbox/upload")
async def inbox_upload(body: Upload, authorization: Optional[str] = Header(None)):
    """Load inbox from the room: one data_inbox file (CSV text), staged by the same loader the Mac ran."""
    who = auth.require(authorization)
    if runner.running:
        raise ReviewError(f"{runner.running} is still running: upload when it ends", 409, "job_running")
    async with store.WRITE_LOCK:
        out = await jobs.load_upload(body.folder, body.name, body.text)
    await store.log_decision(who, "inbox", "upload", f"{body.folder}/{body.name}: {out['events']} events, {out['figures']} figures")
    if out["events"] or out["figures"]:
        publisher.mark_dirty()
    return {"ok": True, **out}


@app.post("/api/scripts")
async def scripts(body: Script, authorization: Optional[str] = Header(None)):
    reviewer = auth.require(authorization)
    if body.script == "apply-review" and reviewer != "Peter":
        raise ReviewError("Only Peter may apply approved rows", 403, "only_peter")
    job = await runner.start_or_drop(await runner.add_script(body.script, reviewer))
    return {"job": job}


@app.post("/api/runs")
async def runs(body: FreshRun, authorization: Optional[str] = Header(None)):
    reviewer = auth.require(authorization)
    return {"job": await runner.start_or_drop(await runner.add_fresh(body.agent, reviewer))}


@app.get("/")
async def root():
    return PlainTextResponse("Review API. See /api/health.")
