#!/opt/api/venv/bin/python
"""Stand-in for the hermes CLI in tests: answers each kind of prompt with fixed JSON."""
import json
import re
import sys

args = sys.argv[1:]
prompt = open(args[args.index("--query-file") + 1], encoding="utf-8").read()
if "SIMULATE-RATE-LIMIT" in prompt:
    print("Error 429: rate limit reached"); sys.exit(1)
if prompt.startswith("Task: revise ONE item"):
    m = re.search(r"Current item \([^)]*\):\n(\{.*?\n\})", prompt, re.S)
    item = json.loads(m.group(1))
    if "SIMULATE-SPACED-CODES" in prompt:  # Helena's case: valid ratings, spelled as words
        if "cooperation_value: high | moderate | low | insufficient_evidence" not in prompt:
            print("the prompt does not list the exact codes"); sys.exit(3)
        item.update(cooperation_value="Insufficient evidence", competition_pressure="insufficient-evidence", verdict="None")
    if "reason_en" in item:
        item["reason_en"] = "Revised by the stand-in agent."
    elif "rationale_en" in item:
        item["rationale_en"] = "Revised by the stand-in agent."
    elif "headline_en" in item:
        item["headline_en"] = "Revised headline."
    print("Here you go:\n" + json.dumps(item))
elif prompt.startswith("Task: a fresh check"):
    print("[]")
elif prompt.startswith("Task: tag staged events"):
    rows = json.loads(prompt.split("rows:\n", 1)[1])
    print(json.dumps([{"event_id": r["event_id"], "action_type": "ai_technology", "signal": "competition",
                       "relevance": "high", "responds_to": "", "summary_zh": "測試摘要", "summary_en": "A test summary."}
                      for r in rows]))
