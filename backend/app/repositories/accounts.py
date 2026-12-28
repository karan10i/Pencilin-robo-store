"""Leads, customers, mailed links and who is signed in, in one SQLite file. All SQL is here."""
import hashlib
import secrets
import sqlite3
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

# unverified: signed up, but the email isn't confirmed. pending: waits for your decision.
Status = Literal["unverified", "pending", "waiting", "approved", "declined"]
Purpose = Literal["verify", "password"]

HOUR = 3600
DAY = 24 * HOUR

TABLES = """
-- Everyone who asked for access.
CREATE TABLE IF NOT EXISTS leads (
  id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, use_case TEXT NOT NULL,
  status TEXT NOT NULL, created REAL NOT NULL, decided REAL);
-- The leads you approved. password is a hash, empty until they have chosen one.
CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY REFERENCES leads, plan_gb REAL NOT NULL, password TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS links (
  hash TEXT PRIMARY KEY, lead TEXT NOT NULL REFERENCES leads, purpose TEXT NOT NULL, ends REAL NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, owner TEXT NOT NULL, ends REAL NOT NULL);
"""

SELECT = """
SELECT leads.*, COALESCE(plan_gb, 0) AS plan_gb, COALESCE(password, '') AS password
FROM leads LEFT JOIN customers USING (id) """


@dataclass(frozen=True)
class Account:
    """A lead, with the plan and password once approved."""
    id: str
    email: str
    name: str
    use_case: str
    status: Status
    created: float
    decided: float | None
    plan_gb: float          # 0 until approved
    password: str           # hashed, "" until chosen


def digest(token: str) -> str:
    """Tokens are stored only as a hash, so a copy of the database opens nothing."""
    return hashlib.sha256(token.encode()).hexdigest()


class Accounts:
    def __init__(self, file: Path):
        file.parent.mkdir(parents=True, exist_ok=True)
        # Every statement is saved at once. Only the event loop uses it: keep the callers async.
        self.db = sqlite3.connect(file, isolation_level=None, check_same_thread=False)
        file.chmod(0o600)
        self.db.row_factory = sqlite3.Row
        self.db.execute("PRAGMA foreign_keys = ON")
        self.db.executescript(TABLES)

    def close(self):
        self.db.close()

    # --- accounts -----------------------------------------------------------------------

    def _one(self, column: str, value: str) -> Account | None:
        row = self.db.execute(f"{SELECT} WHERE leads.{column} = ?", (value,)).fetchone()
        return Account(**row) if row else None

    def get(self, id: str) -> Account | None:
        return self._one("id", id)

    def by_email(self, email: str) -> Account | None:
        return self._one("email", email)

    def all(self) -> list[Account]:
        return [Account(**row) for row in self.db.execute(SELECT + "ORDER BY created DESC")]

    def sign_up(self, email: str, name: str, use_case: str) -> Account:
        """Add a lead. Someone who never confirmed the email can simply sign up again.
        Leads that are never confirmed go after a week."""
        old = "SELECT id FROM leads WHERE status = 'unverified' AND created < ?"
        for table, column in (("links", "lead"), ("leads", "id")):
            self.db.execute(f"DELETE FROM {table} WHERE {column} IN ({old})", (time.time() - 7 * DAY,))
        self.db.execute("INSERT INTO leads VALUES (?, ?, ?, ?, 'unverified', ?, NULL) "
                        "ON CONFLICT (email) DO UPDATE SET name = excluded.name, use_case = excluded.use_case, "
                        "created = excluded.created WHERE status = 'unverified'",
                        (secrets.token_hex(8), email, name, use_case, time.time()))
        return self.by_email(email)

    def confirm_email(self, id: str) -> bool:
        """True the first time."""
        done = self.db.execute("UPDATE leads SET status = 'pending' WHERE id = ? AND status = 'unverified'", (id,))
        return done.rowcount == 1

    def decide(self, id: str, status: Status) -> Account:
        self.db.execute("UPDATE leads SET status = ?, decided = ? WHERE id = ?", (status, time.time(), id))
        return self.get(id)

    def approve(self, id: str, plan_gb: float) -> Account:
        self.db.execute("INSERT OR REPLACE INTO customers (id, plan_gb) VALUES (?, ?)", (id, plan_gb))
        return self.decide(id, "approved")

    def sold_gb(self) -> float:
        return self.db.execute("SELECT COALESCE(SUM(plan_gb), 0) FROM customers").fetchone()[0]

    def set_password(self, id: str, hashed: str) -> None:
        """Also ends every session and mailed link of this account."""
        self.db.execute("UPDATE customers SET password = ? WHERE id = ?", (hashed, id))
        self.db.execute("DELETE FROM sessions WHERE owner = ?", (id,))
        self.db.execute("DELETE FROM links WHERE lead = ?", (id,))

    # --- mailed links -------------------------------------------------------------------

    def make_link(self, account: str, purpose: Purpose, seconds: float) -> str:
        """Return the secret for a new link. Older links for the same purpose stop working."""
        token = secrets.token_urlsafe(32)
        self.db.execute("DELETE FROM links WHERE (lead = ? AND purpose = ?) OR ends < ?",
                        (account, purpose, time.time()))
        self.db.execute("INSERT INTO links VALUES (?, ?, ?, ?)",
                        (digest(token), account, purpose, time.time() + seconds))
        return token

    def from_link(self, token: str, purpose: Purpose) -> Account | None:
        row = self.db.execute("SELECT lead FROM links WHERE hash = ? AND purpose = ? AND ends > ?",
                              (digest(token), purpose, time.time())).fetchone()
        return self.get(row["lead"]) if row else None

    # --- sessions -----------------------------------------------------------------------

    def start_session(self, owner: str, seconds: float) -> str:
        token = secrets.token_urlsafe(32)
        self.db.execute("DELETE FROM sessions WHERE ends < ?", (time.time(),))
        self.db.execute("INSERT INTO sessions VALUES (?, ?, ?)", (digest(token), owner, time.time() + seconds))
        return token

    def session_owner(self, token: str) -> str | None:
        row = self.db.execute("SELECT owner FROM sessions WHERE hash = ? AND ends > ?",
                              (digest(token), time.time())).fetchone()
        return row["owner"] if row else None

    def extend_session(self, token: str, seconds: float) -> None:
        """Writes at most every 20 seconds, however many requests a page makes."""
        ends = time.time() + seconds
        self.db.execute("UPDATE sessions SET ends = ? WHERE hash = ? AND ends < ?",
                        (ends, digest(token), ends - min(20, seconds / 10)))

    def end_session(self, token: str) -> None:
        self.db.execute("DELETE FROM sessions WHERE hash = ?", (digest(token),))
