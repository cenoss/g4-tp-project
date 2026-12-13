"""Admin commands.

  python -m app.manage import <folder> [--sql FILE]          one-time load of the site data, staging rows and decisions log
  python -m app.manage set-password <name> [--sql FILE]      asks for a reviewer's password (twice) and stores its hash
  python -m app.manage publish                               pushes the data snapshot to GitHub now (SQLite mode)

<folder> holds data/ (dashboard/public/data) and staging/ (data_staging).

Without --sql the command writes to the SQLite file (the laptop/Oracle setup, run inside the api container). With
--sql it writes the statements to FILE instead, for Cloudflare D1: `npx wrangler d1 execute psd --remote --file FILE`.
Run it inside the api image (README.md shows the docker command).
"""
import asyncio
import csv
import getpass
import json
import sys
from pathlib import Path

from . import auth, db, store

NUMERIC = {"value", "source_tier"}
REVIEW_COLUMNS = ["ok", "note", "fix_actor", "fix_signal", "fix_relevance", "fix_responds_to"]
# The import's first statement: it fails if the import already ran, and nothing after it runs.
IMPORT_GUARD = ("CREATE TABLE import_done (at TEXT)", ())


def read_csv(path):
    if not path.exists():
        return []
    with path.open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def typed_figure(r):
    """A figures.csv row as the site reads it (Papa dynamicTyping): numbers as numbers, empty cells as null."""
    out = {}
    for k, v in r.items():
        v = (v or "").strip()
        if v == "":
            out[k] = None
        elif k in NUMERIC:
            out[k] = int(v) if v.lstrip("-").isdigit() else float(v)
        else:
            out[k] = v
    return out


def import_statements(folder):
    """Every statement of the one-time import, schema and guard first. Validates the site files before anything."""
    root = Path(folder)
    data, staging = root / "data", root / "staging"
    stmts = [(s, ()) for s in db.statements(db.SCHEMA)] + [IMPORT_GUARD]
    report = []
    for name in store.FILES:
        p = data / name
        rows = [typed_figure(r) for r in read_csv(p)] if name.endswith(".csv") else json.loads(p.read_text(encoding="utf-8"))
        stmts += store.replace_file_statements(name, rows)
        report.append(f"{name}: {len(rows)} records")
    manifest = json.loads((data / "manifest.json").read_text(encoding="utf-8"))
    stmts.append(("INSERT INTO meta (key, data) VALUES (?, ?)", ("manifest", store.dumps_compact(
        {"run_date": manifest.get("run_date"), "coverage": manifest.get("coverage", {})}))))

    # Decisions: the local CSV holds the notes; decisions.json holds rows from elsewhere (no notes). One row each.
    rows = [{"time": r["time"], "reviewer": r["reviewer"], "item": r["item_id"], "decision": r["decision"],
             "note": r.get("note", ""), "job": None} for r in read_csv(staging / "decisions_log.csv")]
    pub = data / "decisions.json"
    rows += [{**r, "note": ""} for r in (json.loads(pub.read_text(encoding="utf-8")).get("rows", []) if pub.exists() else [])]
    seen, unique = set(), []
    for r in rows:
        k = (r["time"][:19], r["reviewer"], r["item"], r["decision"])
        if k not in seen:
            seen.add(k)
            unique.append(r)
    unique.sort(key=lambda r: r["time"])
    stmts += [("INSERT INTO decisions (time, reviewer, item, decision, note, job) VALUES (?, ?, ?, ?, ?, ?)",
               (r["time"], r["reviewer"], r["item"], r["decision"], r.get("note") or "", r.get("job"))) for r in unique]
    report.append(f"decisions: {len(unique)} rows (notes kept private)")

    # Staging: rows waiting in the inbox, with the reviewer's columns and the collector's title and excerpt.
    review = {(r["kind"], r["id"]): r for r in read_csv(staging / "review.csv")}
    cand = {}
    cp = staging / "candidates.jsonl"
    if cp.exists():
        for line in cp.read_text(encoding="utf-8").splitlines():
            if line.strip():
                c = json.loads(line)
                cand[c.get("event_id")] = c
    events = figures = 0
    for e in read_csv(staging / "events.csv"):
        c = cand.get(e["event_id"], {})
        rv = review.get(("event", e["event_id"]), {})
        stmts.append(store.put_staged_statement("event", e["event_id"], {
            **{k: (v or "") for k, v in e.items()}, "title": c.get("title"), "excerpt": c.get("excerpt"),
            "submitted_by": c.get("submitted_by"), **{k: rv.get(k, "") for k in REVIEW_COLUMNS}}))
        events += 1
    for f in read_csv(staging / "figures.csv"):
        rv = review.get(("figure", f["figure_id"]), {})
        stmts.append(store.put_staged_statement("figure", f["figure_id"], {**typed_figure(f), **{k: rv.get(k, "") for k in REVIEW_COLUMNS}}))
        figures += 1
    for name, kind in (("review_log.csv", "review_log"), ("tag_rejected.csv", "tag_rejected")):
        stmts += [("INSERT INTO logs (kind, data) VALUES (?, ?)", (kind, store.dumps_compact(r))) for r in read_csv(staging / name)]
    report.append(f"staging: {events} events, {figures} figures")
    return stmts, report


def write_sql(path, stmts):
    Path(path).write_text(db.to_sql(stmts), encoding="utf-8")
    print(f"Wrote {len(stmts)} statements to {path}")


def ask_password(name):
    pw = getpass.getpass(f"Password for {name}: ")
    if pw != getpass.getpass("Again: "):
        sys.exit("The two entries differ: nothing changed.")
    return pw


async def run_here(stmts):
    await store.connect()
    try:
        await store.db.batch(stmts)
    finally:
        await store.close()


def main(argv):
    sql = None
    if "--sql" in argv:
        i = argv.index("--sql")
        if i + 1 >= len(argv):
            sys.exit(__doc__)
        sql = argv[i + 1]
        argv = argv[:i] + argv[i + 2:]
    try:
        if argv[:1] == ["import"] and len(argv) == 2:
            stmts, report = import_statements(argv[1])
            if sql:
                write_sql(sql, stmts)
            else:
                try:
                    asyncio.run(run_here(stmts))
                except Exception as e:  # noqa: BLE001
                    if "import_done" in str(e):
                        sys.exit("The database already holds an import: the import runs once only.")
                    raise
            print("\n".join(report))
        elif argv[:1] == ["set-password"] and len(argv) == 2:
            stmt = auth.password_statement(argv[1], ask_password(argv[1]))
            if sql:
                write_sql(sql, [stmt])
            else:
                asyncio.run(run_here([stmt]))
                print(f"Password set for {argv[1]}.")
        elif argv[:1] == ["publish"] and not sql:
            asyncio.run(publish())
        else:
            sys.exit(__doc__)
    except ValueError as e:
        sys.exit(str(e))


async def publish():
    from .publish import Publisher

    await store.connect()
    try:
        commit = await Publisher().publish()
        print(f"Published {commit}" if commit else "Nothing changed: GitHub already has this data.")
    finally:
        await store.close()


if __name__ == "__main__":
    main(sys.argv[1:])
