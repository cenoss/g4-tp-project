"""Per-reviewer passwords (scrypt hashes in the users table) and signed sign-in tokens.

A token is `name.expiry.signature` (HMAC-SHA256 with SESSION_SECRET), valid 12 hours. Nothing about a session is
stored: signing out is dropping the token in the browser.
"""
import base64
import hashlib
import hmac
import secrets
import time

from . import config, store
from .rules import REVIEWERS, ReviewError

TOKEN_TTL_S = 12 * 3600
_SCRYPT = {"n": 2 ** 14, "r": 8, "p": 1, "dklen": 32}
MIN_PASSWORD = 10

# Wrong-password lockout, per reviewer name: 5 failures lock that name for 5 minutes.
_fails: dict = {}
MAX_FAILS, LOCK_S = 5, 300


def hash_password(password):
    salt = secrets.token_bytes(16)
    if not hasattr(hashlib, "scrypt"):
        raise ValueError("This Python has no scrypt: run the command inside the api image (see README.md)")
    key = hashlib.scrypt(password.encode(), salt=salt, **_SCRYPT)
    return "scrypt$" + base64.b64encode(salt).decode() + "$" + base64.b64encode(key).decode()


def check_password(password, stored):
    try:
        scheme, salt, key = stored.split("$")
        if scheme != "scrypt":
            return False
        got = hashlib.scrypt(password.encode(), salt=base64.b64decode(salt), **_SCRYPT)
        return hmac.compare_digest(got, base64.b64decode(key))
    except (ValueError, AttributeError):
        return False


def password_statement(name, password):
    """The SQL that stores a reviewer's password hash (run here, or written to a file for D1)."""
    if name not in REVIEWERS:
        raise ValueError(f'"{name}" is not a reviewer ({", ".join(REVIEWERS)})')
    if len(password) < MIN_PASSWORD:
        raise ValueError(f"Use at least {MIN_PASSWORD} characters")
    return store.set_user_statement(name, hash_password(password))


async def set_password(name, password):
    await store.db.query(*password_statement(name, password))


def _sign(payload):
    if not config.SESSION_SECRET:
        raise ReviewError("SESSION_SECRET is not set on the server", 503, "not_configured")
    return hmac.new(config.SESSION_SECRET.encode(), payload.encode(), hashlib.sha256).hexdigest()


def make_token(name):
    payload = f"{name}.{int(time.time()) + TOKEN_TTL_S}"
    return f"{payload}.{_sign(payload)}"


def reviewer_from_token(token):
    """The reviewer a valid token names, else None."""
    try:
        name, exp, sig = str(token).rsplit(".", 2)
    except ValueError:
        return None
    if not hmac.compare_digest(sig, _sign(f"{name}.{exp}")):
        return None
    if not exp.isdigit() or int(exp) < time.time() or name not in REVIEWERS:
        return None
    return name


async def login(name, password):
    if name not in REVIEWERS:
        raise ReviewError(f'"{name}" is not a reviewer', 403, "not_reviewer")
    until = _fails.get(name, (0, 0))[1]
    if until > time.time():
        raise ReviewError("Too many wrong passwords: wait a few minutes", 429, "rate_limited")
    hashed = await store.user_hash(name)
    if not hashed or not check_password(str(password or ""), hashed):
        count = _fails.get(name, (0, 0))[0] + 1
        _fails[name] = (0, time.time() + LOCK_S) if count >= MAX_FAILS else (count, 0)
        raise ReviewError("Wrong password, or no password set for this reviewer", 401, "pin_wrong")
    _fails.pop(name, None)
    return make_token(name)


def require(authorization):
    """The signed-in reviewer from an `Authorization: Bearer <token>` header, or a 401."""
    token = (authorization or "").removeprefix("Bearer ").strip()
    name = reviewer_from_token(token) if token else None
    if not name:
        raise ReviewError("Sign in again", 401, "pin_wrong")
    return name
