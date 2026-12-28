"""Signing in and out, for customers and for the admin."""
import asyncio

from ..core import config
from ..core.errors import AppError
from ..core.limiter import Limiter
from ..core.security import hash_password, password_matches
from ..repositories.accounts import Account, Accounts, digest

# Changes with the password, so changing it in .env signs the admin out everywhere.
ADMIN_HASH = hash_password(config.ADMIN_PASSWORD)
ADMIN = "admin-" + digest(config.ADMIN_PASSWORD)[:16]
# The pages sign out after IDLE_SECONDS exactly. The server waits a little longer, because
# the pages report scrolling and typing only once a minute.
SESSION_SECONDS = config.IDLE_SECONDS + 60


class SessionService:
    def __init__(self, accounts: Accounts):
        self.accounts = accounts
        self.wrong_by_address = Limiter(10, 15 * 60)
        self.wrong_by_email = Limiter(50, 15 * 60)      # higher, or a stranger could lock someone out

    async def login(self, email: str, password: str, address: str) -> tuple[str, str]:
        """Returns the secret for the cookie, and the role."""
        email = email.strip().lower()
        # Counted before the slow check, so that many tries at the same moment count too.
        self.wrong_by_address.add(address)
        self.wrong_by_email.add(email)
        if email == config.ADMIN_EMAIL:
            owner, role, hashed = ADMIN, "admin", ADMIN_HASH
        else:
            account = self.accounts.by_email(email)
            approved = account is not None and account.status == "approved"
            owner, role, hashed = account.id if account else "", "customer", account.password if approved else ""
        if not await asyncio.to_thread(password_matches, password, hashed):
            raise AppError(401, "Wrong email or password.")
        self.wrong_by_address.take_back(address)
        self.wrong_by_email.take_back(email)
        return self.accounts.start_session(owner, SESSION_SECONDS), role

    async def logout(self, token: str) -> None:
        self.accounts.end_session(token)

    async def me(self, token: str) -> dict:
        """Who is signed in, and what the pages need to know about the app."""
        account = self._customer(token)
        role = "customer" if account else "admin" if self.accounts.session_owner(token) == ADMIN else None
        return {"role": role, "name": config.APP_NAME, "person": account.name if account else None,
                "email": account.email if account else None, "accept": config.ALLOWED_TYPES,
                "max_upload": config.MAX_UPLOAD_MB * 1_000_000, "idle_seconds": config.IDLE_SECONDS,
                "test_mail": config.TEST_MAIL}

    # --- used by api/deps.py before every other call --------------------------------------

    async def customer(self, token: str, active: bool = True) -> Account:
        """The signed-in customer. `active` keeps the session alive."""
        account = self._customer(token)
        if not account:
            raise AppError(401, "Please sign in.")
        if active:
            self.accounts.extend_session(token, SESSION_SECONDS)
        return account

    async def admin(self, token: str, active: bool = True) -> None:
        if self.accounts.session_owner(token) != ADMIN:
            raise AppError(401, "Please sign in as the admin.")
        if active:
            self.accounts.extend_session(token, SESSION_SECONDS)

    async def anyone(self, token: str) -> None:
        """Keeps the session of a customer or the admin alive."""
        if not self.accounts.session_owner(token):
            raise AppError(401, "Please sign in.")
        self.accounts.extend_session(token, SESSION_SECONDS)

    def _customer(self, token: str) -> Account | None:
        owner = self.accounts.session_owner(token)
        account = self.accounts.get(owner) if owner else None
        return account if account and account.status == "approved" else None
