"""SQL access, one interface for two engines (both SQLite):

- D1 on Cloudflare: the container posts statements to http://d1.internal/query; the Worker in front of it
  (worker/src/index.js) intercepts that host and runs them on the D1 binding. A batch runs as one transaction.
- A local SQLite file (DATABASE_PATH): the laptop/Oracle fallback and the tests.

`query(sql, params)` returns rows as dicts; `batch([(sql, params), ...])` runs statements atomically.
"""
import asyncio
import sqlite3
from pathlib import Path

from . import config

SCHEMA = (Path(__file__).parent / "schema.sql").read_text(encoding="utf-8")
D1_URL = "http://d1.internal/query"


class Database:
    async def query(self, sql, params=()):
        return (await self.batch([(sql, params)]))[0]

    async def setup(self):
        await self.batch([(s, ()) for s in statements(SCHEMA)])


class SQLiteDB(Database):
    def __init__(self, path):
        if path != ":memory:":
            Path(path).parent.mkdir(parents=True, exist_ok=True)
        self.conn = sqlite3.connect(path, check_same_thread=False, isolation_level=None)
        self.conn.row_factory = sqlite3.Row
        self.conn.execute("PRAGMA journal_mode=WAL")
        self.lock = asyncio.Lock()

    def _run(self, stmts):
        cur = self.conn.cursor()
        cur.execute("BEGIN")
        try:
            out = [[dict(r) for r in cur.execute(sql, tuple(params)).fetchall()] for sql, params in stmts]
            cur.execute("COMMIT")
            return out
        except Exception:
            cur.execute("ROLLBACK")
            raise

    async def batch(self, stmts):
        async with self.lock:
            return await asyncio.to_thread(self._run, list(stmts))

    async def close(self):
        self.conn.close()


class D1(Database):
    def __init__(self, transport=None):
        import httpx  # only in the container: the admin commands run with plain Python

        self.http = httpx.AsyncClient(timeout=30, transport=transport)

    async def batch(self, stmts):
        body = {"statements": [{"sql": sql, "params": list(params)} for sql, params in stmts]}
        res = await self.http.post(D1_URL, json=body)
        if res.status_code != 200:
            raise RuntimeError(f"D1 {res.status_code}: {res.text[:300]}")
        return res.json()["results"]

    async def close(self):
        await self.http.aclose()


def statements(script):
    """The statements of a SQL script: comment lines dropped (ours has no semicolons inside strings)."""
    code = "\n".join(line for line in script.splitlines() if not line.lstrip().startswith("--"))
    return [s.strip() for s in code.split(";") if s.strip()]


def literal(v):
    """A value as a SQL literal, for statements written to a file (wrangler d1 execute --file)."""
    if v is None:
        return "NULL"
    if isinstance(v, bool):
        return str(int(v))
    if isinstance(v, (int, float)):
        return repr(v)
    return "'" + str(v).replace("'", "''") + "'"


def to_sql(stmts):
    """Statements with their parameters filled in, one per line (our SQL has no '?' other than placeholders)."""
    out = []
    for sql, params in stmts:
        parts = sql.split("?")
        if len(parts) != len(params) + 1:
            raise ValueError(f"parameter count mismatch in: {sql}")
        out.append("".join(p + (literal(params[i]) if i < len(params) else "") for i, p in enumerate(parts)) + ";")
    return "\n".join(out) + "\n"


def connect():
    """D1 when running in the Cloudflare container (DATABASE=d1), else the SQLite file."""
    return D1() if config.DATABASE == "d1" else SQLiteDB(config.DATABASE_PATH)
