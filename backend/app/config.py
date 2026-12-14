"""Settings, all from the environment (backend/.env on the server, never committed)."""
import os

from .rules import parse_approvals


def _env(name, default=None):
    v = os.environ.get(name)
    return v if v not in (None, "") else default


# d1 in the Cloudflare container (the Worker sets it); otherwise a SQLite file (laptop/Oracle fallback, tests).
DATABASE = _env("DATABASE", "sqlite")
DATABASE_PATH = _env("DATABASE_PATH", "/opt/data/db/review.db")
SESSION_SECRET = _env("SESSION_SECRET")  # signs sign-in tokens; required
REQUIRED_APPROVALS = parse_approvals(_env("REQUIRED_APPROVALS"))
# The site's origins allowed to call the API from a browser.
ALLOWED_ORIGINS = [o.strip() for o in _env("ALLOWED_ORIGINS", "https://cenoss.github.io").split(",") if o.strip()]

# Snapshot publishing: a commit of dashboard/public/data/* to GitHub, which redeploys the management site.
GITHUB_TOKEN = _env("GITHUB_TOKEN")
GITHUB_REPO = _env("GITHUB_REPO", "cenoss/g4-tp-project")
GITHUB_BRANCH = _env("GITHUB_BRANCH", "main")
GITHUB_DATA_DIR = _env("GITHUB_DATA_DIR", "dashboard/public/data")
PUBLISH_DELAY_S = 60  # waits this long after the last change, so a burst is one commit

# Hermes: the CLI inside this image, its home, and where runs start (outside any project folder).
HERMES_BIN = _env("HERMES_BIN", "hermes")
HERMES_HOME = _env("HERMES_HOME", "/opt/data")
HERMES_RUNS = _env("HERMES_RUNS", "/opt/data/hermes-runs")
JOB_TIMEOUT_S = 20 * 60
# The collector (dashboard/scripts/collect, copied into the image): the first step of the Evidence Analyst's run.
COLLECT_CMD = _env("COLLECT_CMD", "node /opt/collector/scripts/collect/run.mjs").split()
INBOX_CMD = _env("INBOX_CMD", "node /opt/collector/scripts/collect/inbox.mjs").split()
COLLECT_DAYS = 14  # each run reads the last two weeks; the collector skips what is already staged or verified
COLLECT_TIMEOUT_S = 15 * 60
YOUTUBE_API_KEY = _env("YOUTUBE_API_KEY", "")
HALT_COOLDOWN_S = 15 * 60  # after a model limit, runs pause this long

# Scheduled runs, 09:00 Taipei time (PRD §5): Monday the Evidence Analyst (collect, then tag); Friday the Research
# Synthesist (ratings), then the Business Strategist (cards, and the brief and headline for the last full week).
# Each runs once a week, in this order (one job at a time). WEEKLY_RUN=off disables them (tests, local runs).
WEEKLY_RUN = _env("WEEKLY_RUN", "on") != "off"
WEEKLY_HOUR = 9
SCHEDULE = [  # (meta key, weekday with Monday 0, agent, waits for H2): Monday, collection first; the ratings and the
    # brief for last week follow once the collected rows are checked (H2 empty), so the brief sees last week's moves.
    ("weekly", 0, "evidence-analyst", False),
    ("rate", 0, "research-synthesist", True),
    ("advise", 0, "business-strategist", True),
]
