#!/opt/api/venv/bin/python
"""Stand-in for the collector in tests: checks it was given the inbox, then stages one new event (once)."""
import csv
import json
import os
import sys
from pathlib import Path

args = sys.argv[1:]
assert "--from" in args and "--to" in args, args
staging = Path(os.environ["ETL_STAGING"])
assert (Path(os.environ["ETL_VERIFIED"]) / "events.json").exists()
with (staging / "events.csv").open(encoding="utf-8", newline="") as f:
    rows = list(csv.DictReader(f))
    columns = list(rows[0].keys()) if rows else None
ids = {r["event_id"] for r in rows}
assert "EV-20261201-901" in ids or not rows, "the collector must see what is already staged"
new = "EV-20261202-902"
if new not in ids:
    with (staging / "events.csv").open("a", encoding="utf-8", newline="") as f:
        csv.DictWriter(f, fieldnames=columns, lineterminator="\n").writerow(
            {c: "" for c in columns} | {"event_id": new, "event_date": "2026-12-02", "actor": "Meta",
                                        "source_name": "Meta Newsroom", "source_url": "https://about.fb.com/news/test", "source_tier": "1"})
    with (staging / "candidates.jsonl").open("a", encoding="utf-8") as f:
        f.write(json.dumps({"event_id": new, "title": "Meta tests a news feature", "excerpt": "A test excerpt."}) + "\n")
with (staging / "run_log.csv").open("w", encoding="utf-8") as f:
    f.write("run_date,agent,query_or_source,error_type,action_taken,outcome\n2026-12-14,collector,test: ok,none,none,Logged\n")
print("Staged 1 new rows (0 duplicates, 0 over the weekly cap).")
