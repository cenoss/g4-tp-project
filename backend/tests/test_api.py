"""The API end to end against a SQLite file (the same SQL D1 runs) and the stand-in hermes, on a copy of the real data.

Run inside the api image: see backend/README.md ("Tests").
"""
import csv
import json
import os
import shutil
import sqlite3
import tempfile
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest

HERE = Path(__file__).parent
DB_FILE = Path(tempfile.mkdtemp()) / "review.db"
os.environ.update(DATABASE="sqlite", DATABASE_PATH=str(DB_FILE), SESSION_SECRET="test-secret-not-real", WEEKLY_RUN="off",
                  REQUIRED_APPROVALS="2", HERMES_BIN=str(HERE / "fake_hermes.py"), COLLECT_CMD=str(HERE / "fake_collect.py"), HERMES_RUNS="/tmp/hermes-runs")

from fastapi.testclient import TestClient  # noqa: E402

from app import auth, config, db, manage, store  # noqa: E402
from app.main import app  # noqa: E402

DATA = HERE / "data"  # a fixed copy of dashboard/public/data (commit 2e083ef): the live files change with every review
ORIGIN = "https://cenoss.github.io"


@pytest.fixture(scope="module")
def client(tmp_path_factory):
    staging = tmp_path_factory.mktemp("import")
    shutil.copytree(DATA, staging / "data")
    (staging / "staging").mkdir()
    with (staging / "staging" / "decisions_log.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["time", "reviewer", "item_id", "decision", "note"])
        w.writerow(["2026-12-06T14:17:30.651Z", "Peter", "rec:REC-001", "approve", "a private note"])
    with (staging / "staging" / "events.csv").open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=store.EVENT_COLUMNS)
        w.writeheader()
        w.writerow({"event_id": "EV-20261201-901", "event_date": "2026-12-01", "actor": "Google", "target": "",
                    "source_name": "Google Blog", "source_url": "https://blog.google/test", "source_tier": "1"})
    stmts, _ = manage.import_statements(str(staging))
    with TestClient(app) as c:
        c.portal.call(store.db.batch, stmts)
        c.portal.call(auth.set_password, "Peter", "peter-test-password")
        c.portal.call(auth.set_password, "ShihminLo", "prof-test-password")
        with pytest.raises(Exception, match="import_done"):  # the import runs once only
            c.portal.call(store.db.batch, stmts)
        yield c
    shutil.rmtree(DB_FILE.parent)


def test_sql_file_matches_direct_import(tmp_path):
    """The --sql output (what wrangler d1 execute runs) loads the same rows as the direct import."""
    root = tmp_path / "imp"
    shutil.copytree(DATA, root / "data")
    (root / "staging").mkdir()
    stmts, _ = manage.import_statements(str(root))
    con = sqlite3.connect(":memory:")
    con.executescript(db.to_sql(stmts))
    events = json.loads((DATA / "events.json").read_text(encoding="utf-8"))
    got = [json.loads(r[0]) for r in con.execute("SELECT data FROM records WHERE file = 'events.json' ORDER BY seq")]
    assert got == events
    with pytest.raises(sqlite3.OperationalError, match="import_done"):
        con.executescript(db.to_sql(stmts))


def login(c, name, pw):
    r = c.post("/api/session", json={"reviewer": name, "password": pw})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}


def wait_job(c, job_id, timeout=30):
    end = time.time() + timeout
    while time.time() < end:
        job = next(j for j in c.get("/api/jobs").json()["jobs"] if j["id"] == job_id)
        if job["status"] not in ("queued", "running"):
            return job
        time.sleep(0.2)
    raise AssertionError(f"{job_id} did not finish")


def test_files_render_as_published(client):
    for name in store.FILES:
        served = client.get(f"/api/data/{name}").text
        original = (DATA / name).read_text(encoding="utf-8")
        if name.endswith(".csv"):
            assert list(csv.reader(served.splitlines())) == list(csv.reader(original.strip().splitlines())), name
        else:
            assert json.loads(served) == json.loads(original), name
    assert client.get("/api/data/manifest.json").json()["headline_status"] in ("approved", "draft")
    assert client.get("/api/data/secrets.txt").status_code == 404


def test_health_status_and_cors(client):
    assert client.get("/api/health").json()["database"] is True
    assert client.post("/internal/weekly").status_code == 404
    assert client.post("/internal/weekly", headers={"x-cron-key": "wrong"}).status_code == 404
    schedule = config.SCHEDULE
    config.SCHEDULE = [(k, 7, a, h2) for k, _, a, h2 in schedule]  # a day that never comes: nothing starts
    try:
        assert client.post("/internal/weekly", headers={"x-cron-key": "test-secret-not-real"}).json() == {"ok": True, "weekly": "not due", "pending": False}
    finally:
        config.SCHEDULE = schedule
    from app.main import weekly_if_due
    tpe = timezone(timedelta(hours=8))
    early = datetime(2026, 12, 14, 8, 0, tzinfo=tpe)  # Monday before 09:00
    assert client.portal.call(weekly_if_due, early) == "not due"
    s = client.get("/api/status").json()
    assert s["ok"] and s["required"] == 2 and "ShihminLo" in s["reviewers"]
    pre = client.options("/api/decide", headers={"Origin": ORIGIN, "Access-Control-Request-Method": "POST",
                                                 "Access-Control-Request-Headers": "authorization,content-type"})
    assert pre.headers.get("access-control-allow-origin") == ORIGIN
    other = client.options("/api/decide", headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "POST"})
    assert other.headers.get("access-control-allow-origin") is None


def test_sign_in(client):
    r = client.post("/api/session", json={"reviewer": "Peter", "password": "wrong-password"})
    assert r.status_code == 401 and r.json()["code"] == "pin_wrong"
    assert client.post("/api/session", json={"reviewer": "Adam", "password": "anything-at-all"}).status_code == 401  # no password set
    h = login(client, "Peter", "peter-test-password")
    assert client.post("/api/session", json={}, headers=h).json()["reviewer"] == "Peter"
    assert client.post("/api/decide", json={"id": "rec:REC-002", "action": "approve"}).status_code == 401
    forged = {"Authorization": "Bearer Peter.9999999999.deadbeef"}
    assert client.post("/api/decide", json={"id": "rec:REC-002", "action": "approve"}, headers=forged).status_code == 401


def test_second_approval_and_private_notes(client):
    prof = login(client, "ShihminLo", "prof-test-password")
    r = client.post("/api/decide", json={"id": "verdict:Google:2026-12-06", "action": "approve", "note": "prof note"}, headers=prof)
    assert r.status_code == 200, r.text
    assert r.json()["record"]["approved_by"] == "Peter, ShihminLo"
    google = next(v for v in client.get("/api/data/verdicts.json").json() if v["platform"] == "Google")
    assert google["status"] == "approved" and google["approvals"] == ["Peter", "ShihminLo"]
    again = client.post("/api/decide", json={"id": "verdict:Google:2026-12-06", "action": "approve"}, headers=prof)
    assert again.status_code == 409 and again.json()["code"] == "already_full"
    history = client.get("/api/data/decisions.json").json()
    assert any(r["reviewer"] == "ShihminLo" for r in history["rows"])
    assert "note" not in json.dumps(history) and "private" not in json.dumps(history)


def test_request_changes_then_agent_revision(client):
    peter = login(client, "Peter", "peter-test-password")
    r = client.post("/api/decide", json={"id": "rec:REC-002", "action": "request_changes", "note": "tighten the rationale"}, headers=peter)
    assert r.status_code == 200, r.text
    job = r.json()["job"]
    assert job["status"] == "queued" and job["agent"] == "business-strategist"
    blocked = client.post("/api/decide", json={"id": "rec:REC-002", "action": "approve"}, headers=login(client, "ShihminLo", "prof-test-password"))
    assert blocked.status_code == 409 and blocked.json()["code"] == "agent_pending"
    assert client.post(f"/api/jobs/{job['id']}/run", headers=peter).status_code == 200
    done = wait_job(client, job["id"])
    assert done["status"] == "done", (done.get("message"), done.get("log", "")[-600:])
    assert done["changed"] == ["rec:REC-002"] and done["fields"]["rec:REC-002"] == ["rationale_en"]
    rec = next(x for x in client.get("/api/data/recommendations.json").json() if x["rec_id"] == "REC-002")
    assert rec["rationale_en"] == "Revised by the stand-in agent." and "change_request" not in rec and rec["status"] == "draft"
    assert any(r["decision"] == "revised" and r["job"] == job["id"] for r in client.get("/api/data/decisions.json").json()["rows"])


def test_revision_with_spelled_out_codes_is_accepted(client):
    """Helena's failed run: the model wrote "Insufficient evidence" for insufficient_evidence. Read as the code."""
    helena = login(client, "Peter", "peter-test-password")
    yt = next(v for v in client.get("/api/data/verdicts.json").json() if v["platform"] == "YouTube")
    item = f"verdict:YouTube:{yt['rated_date']}"
    job = client.post("/api/decide", json={"id": item, "action": "request_changes", "note": "SIMULATE-SPACED-CODES"}, headers=helena).json()["job"]
    client.post(f"/api/jobs/{job['id']}/run", headers=helena)
    done = wait_job(client, job["id"])
    assert done["status"] == "done", (done.get("message"), done.get("log", "")[-600:])
    yt = next(v for v in client.get("/api/data/verdicts.json").json() if v["platform"] == "YouTube")
    assert (yt["cooperation_value"], yt["competition_pressure"], yt["verdict"]) == ("insufficient_evidence", "insufficient_evidence", "none")


def test_fresh_runs_and_inbox(client):
    peter = login(client, "Peter", "peter-test-password")
    assert client.get("/api/inbox").json()["rows"] == []  # the staged event is not tagged yet
    # The Evidence Analyst's run: the collector stages one new event, then both untagged events are tagged.
    run = client.post("/api/runs", json={"agent": "evidence-analyst"}, headers=peter).json()["job"]
    done = wait_job(client, run["id"])
    assert done["status"] == "done", (done.get("message"), done.get("log", "")[-600:])
    assert done["message"].startswith("Collected 1 new events and 0 new figures. Tagging finished: 2 tagged"), done["message"]
    assert "step 1: collecting" in done["log"] and "step 2: tagging" in done["log"]
    rows = client.get("/api/inbox").json()["rows"]
    assert [r["id"] for r in rows] == ["EV-20261201-901", "EV-20261202-902"]
    assert rows[1]["who"] == "Meta → market" or rows[1]["who"].startswith("Meta")
    assert client.post("/api/inbox/save", json={"rows": [{"kind": "event", "id": "EV-20261201-901", "ok": "maybe"}]}, headers=peter).status_code == 400
    assert client.post("/api/inbox/save", json={"rows": [{"kind": "event", "id": "EV-20261201-901", "ok": "y"}]}, headers=peter).json()["ok"]
    prof = login(client, "ShihminLo", "prof-test-password")
    refused = client.post("/api/scripts", json={"script": "apply-review"}, headers=prof)
    assert refused.status_code == 403 and refused.json()["code"] == "only_peter"
    # Collect in the room is the same Evidence Analyst run; nothing new this time (the collector skips what is staged).
    again = client.post("/api/scripts", json={"script": "collect"}, headers=peter).json()["job"]
    assert again["agent"] == "evidence-analyst"
    assert wait_job(client, again["id"])["message"].startswith("Collected 0 new events")
    assert client.post("/api/scripts", json={"script": "load-inbox"}, headers=peter).status_code == 400  # it is an upload now
    apply = client.post("/api/scripts", json={"script": "apply-review"}, headers=peter).json()["job"]
    finished = wait_job(client, apply["id"])
    assert finished["status"] == "done", finished
    events = client.get("/api/data/events.json").json()
    added = next(e for e in events if e["event_id"] == "EV-20261201-901")
    assert added["checked_by"] == "Peter" and added["target"] == "market" and added["source_tier"] == 1
    assert [r["id"] for r in client.get("/api/inbox").json()["rows"]] == ["EV-20261202-902"]  # not marked: stays
    fresh = client.post("/api/runs", json={"agent": "research-synthesist"}, headers=peter).json()["job"]
    assert wait_job(client, fresh["id"])["message"] == "No change proposed"


def test_publish_commits_snapshot_and_retries_moved_branch(client):
    import httpx

    from app.publish import Publisher
    calls, heads = [], iter(["c1", "c2"])

    def github(req):
        calls.append(f"{req.method} {req.url.path}")
        p = req.url.path
        if p.endswith("/git/ref/heads/main"):
            return httpx.Response(200, json={"object": {"sha": next(heads)}})
        if "/git/commits/" in p:
            return httpx.Response(200, json={"tree": {"sha": "base"}})
        if p.endswith("/git/trees"):
            body = json.loads(req.content)
            assert body["base_tree"] == "base"
            paths = {t["path"] for t in body["tree"]}
            assert "dashboard/public/data/decisions.json" in paths and "dashboard/public/data/figures.csv" in paths
            assert "private note" not in req.content.decode()
            return httpx.Response(201, json={"sha": "newtree"})
        if p.endswith("/git/commits"):
            return httpx.Response(201, json={"sha": "newcommit"})
        if p.endswith("/git/refs/heads/main"):
            assert json.loads(req.content)["force"] is False
            return httpx.Response(422 if calls.count(f"{req.method} {p}") == 1 else 200, json={})
        return httpx.Response(404)

    config.GITHUB_TOKEN = "test-token-not-real"
    try:
        pub = Publisher(client=httpx.AsyncClient(transport=httpx.MockTransport(github)))
        assert client.portal.call(pub.publish) == "newcommit"
        assert sum(c.startswith("PATCH") for c in calls) == 2  # the first update met a moved branch and was rebuilt
    finally:
        config.GITHUB_TOKEN = None


def test_manual_record_from_the_room(client):
    """A reviewer adds a record in the room: checked like manual_records.csv, staged under their name, never published."""
    rec = {"event_date": "2026-12-03", "actor": "LINE", "source_name": "LINE Today notice", "source_tier": 1,
           "source_url": "https://today.line.me/tw/v3/test-manual", "summary_en": "LINE tests a publisher revenue panel",
           "summary_zh": "LINE測試媒體分潤面板", "action_type": "alliance_partnership", "signal": "cooperation", "relevance": "high"}
    assert client.post("/api/inbox/manual", json={"record": rec}).status_code == 401
    calista = login(client, "Peter", "peter-test-password")
    bad = client.post("/api/inbox/manual", json={"record": {**rec, "source_url": "not a link", "actor": "Nobody"}}, headers=calista)
    assert bad.status_code == 400 and "actor" in bad.json()["error"] and "source_url" in bad.json()["error"]
    r = client.post("/api/inbox/manual", json={"record": rec}, headers=calista)
    assert r.status_code == 200, r.text
    assert r.json()["tagged"] is True and r.json()["id"].startswith("EV-20261203-")
    row = next(x for x in client.get("/api/inbox").json()["rows"] if x["id"] == r.json()["id"])
    assert row["who"] == "LINE" and row["source_tier"] == "1"
    again = client.post("/api/inbox/manual", json={"record": rec}, headers=calista)
    assert again.status_code == 409 and again.json()["code"] == "duplicate"
    untagged = {k: v for k, v in rec.items() if k not in ("action_type", "signal", "relevance", "summary_zh")}
    r2 = client.post("/api/inbox/manual", json={"record": {**untagged, "source_url": "https://today.line.me/tw/v3/test-2"}}, headers=calista)
    assert r2.status_code == 200 and r2.json()["tagged"] is False  # waits for the Evidence Analyst
    assert r2.json()["id"] not in {x["id"] for x in client.get("/api/inbox").json()["rows"]}
    assert "test-manual" not in json.dumps(client.get("/api/data/events.json").json())


def test_inbox_upload_from_the_room(client):
    """Load inbox without the Mac: an uploaded data_inbox file goes through the real loader (inbox.mjs) and is staged."""
    figures = ("subject,metric,detail,period,value,unit,source_name,source_url,source_tier\n"
               "ETtoday,weekly_use_pct,test-upload,2026,31,pct,Reuters Institute DNR 2026,https://reutersinstitute.politics.ox.ac.uk/test-upload,1\n"
               "ETtoday,not_a_metric,,2026,5,pct,Reuters Institute DNR 2026,https://reutersinstitute.politics.ox.ac.uk/test-upload,1\n")
    body = {"folder": "reuters_dnr", "name": "figures.csv", "text": figures}
    assert client.post("/api/inbox/upload", json=body).status_code == 401
    peter = login(client, "Peter", "peter-test-password")
    wrong = client.post("/api/inbox/upload", json={**body, "name": "events.csv"}, headers=peter)
    assert wrong.status_code == 400 and "reuters_dnr takes figures.csv" in wrong.json()["error"]
    r = client.post("/api/inbox/upload", json=body, headers=peter)
    assert r.status_code == 200, r.text
    out = r.json()
    assert (out["figures"], out["events"], out["rejected"]) == (1, 0, 1), out
    assert "metric" in out["rejected_rows"][0]["reason"]
    rows = client.get("/api/inbox").json()["rows"]
    assert any(x["kind"] == "figure" and "test-upload" in json.dumps(x) for x in rows)
    again = client.post("/api/inbox/upload", json=body, headers=peter).json()
    assert (again["figures"], again["skipped"]) == (0, 1)  # the loader skips what is already staged
    events = ("event_date,actor,target,summary_zh,summary_en,source_name,source_url,source_tier,submitted_by\n"
              "2026-12-04,TVBS,,TVBS測試,TVBS tests a news app,TVBS,https://news.tvbs.com.tw/test-upload,2,Peter\n")
    e = client.post("/api/inbox/upload", json={"folder": "manual", "name": "manual_records.csv", "text": events}, headers=peter).json()
    assert e["events"] == 1, e


def test_monday_drafting_adds_and_backfills_week_briefs(client):
    """Monday: the Business Strategist's run first adds a draft brief for every week after the newest brief, up to the
    last full week, rules filled in; once a week; a later run refreshes an unapproved brief whose moves changed."""
    from app import jobs, store
    newest = max(b["week"] for b in client.get("/api/data/watch_briefs.json").json())
    weeks = client.portal.call(jobs.add_week_brief, "2026-12-07")  # a Monday: the last full week is 2026-W49
    assert weeks and weeks[-1] == "2026-W49" and all(w > newest for w in weeks) and weeks == sorted(weeks)
    assert client.portal.call(jobs.add_week_brief, "2026-12-11") == []  # once a week, nothing changed
    brief = next(b for b in client.get("/api/data/watch_briefs.json").json() if b["week"] == "2026-W49")
    assert (brief["period_start"], brief["period_end"], brief["status"], brief["headline_en"]) == ("2026-11-30", "2026-12-06", "draft", None)
    google = next(m for m in brief["moves"] if m["event_id"] == "EV-20261201-901")  # verified earlier, tagged high
    assert google["response"] in ("cooperate_adapt", "respond_fast") and google["rec_ids"] == []
    assert any(t["trigger"] == "platform_move" and t["player"] == "Google" for t in brief["triggers_fired"])

    async def written_then_new_move():
        async with store.WRITE_LOCK:
            b = next(x for x in await store.read_file("watch_briefs.json") if x["week"] == "2026-W49")
            await store.replace_record("watch_briefs.json", "2026-W49", {**b, "headline_en": "old", "headline_zh": "舊", "moves": b["moves"][1:]})
            return await jobs.add_week_brief("2026-12-10")
    assert client.portal.call(written_then_new_move) == ["2026-W49"]  # moves differ from the rules: rebuilt, headline cleared
    brief = next(b for b in client.get("/api/data/watch_briefs.json").json() if b["week"] == "2026-W49")
    assert brief["headline_en"] is None and any(m["event_id"] == "EV-20261201-901" for m in brief["moves"])
    m = client.get("/api/data/manifest.json").json()
    assert m["headline_en"] is None and m["headline_status"] == "draft"  # the Harbor waits for H4 approval
    peter = login(client, "Peter", "peter-test-password")
    run = client.post("/api/runs", json={"agent": "business-strategist"}, headers=peter).json()["job"]
    done = wait_job(client, run["id"])
    assert done["status"] == "done" and "added the draft brief for" in done["log"], done


def test_provider_limit_pauses_runs(client):
    """Last: it leaves the runner paused."""
    peter = login(client, "Peter", "peter-test-password")
    r = client.post("/api/decide", json={"id": "rec:REC-003", "action": "request_changes", "note": "SIMULATE-RATE-LIMIT"}, headers=peter)
    job = r.json()["job"]
    client.post(f"/api/jobs/{job['id']}/run", headers=peter)
    assert wait_job(client, job["id"])["status"] == "stopped_limit"
    assert client.get("/api/status").json()["halted"] is True
    refused = client.post("/api/runs", json={"agent": "research-synthesist"}, headers=peter)
    assert refused.status_code == 409 and refused.json()["code"] == "halted"
