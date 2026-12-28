"""Asking for access: sign up, confirm the email, choose a password."""
import asyncio

from ..core import config
from ..core.errors import AppError
from ..core.limiter import Limiter
from ..core.security import hash_password
from ..mail import Mailer, messages
from ..repositories.accounts import DAY, HOUR, Accounts
from .sessions import SESSION_SECONDS

OLD_LINK = "This link is too old or was already used."


class AccessService:
    """Where a method returns a string, it says why a mail could not be sent ("" when all is well)."""

    # Seconds. An answer that comes sooner or later would tell who has an account.
    same_time = 1.5

    def __init__(self, accounts: Accounts, mailer: Mailer):
        self.accounts, self.mailer = accounts, mailer
        self.mails_per_address = Limiter(10, HOUR)
        self.mails_per_email = Limiter(3, HOUR)      # so nobody can flood someone else's inbox

    async def sign_up(self, name: str, email: str, use_case: str, address: str) -> None:
        """The answer is the same for a known email, so nobody can find out who is a customer."""
        self._limit_mails(address, email)
        if email == config.ADMIN_EMAIL:
            return await asyncio.sleep(self.same_time)
        account = self.accounts.by_email(email)
        if account and account.status != "unverified":
            mail = messages.already_known(account)
        else:
            account = self.accounts.sign_up(email, name, use_case)
            mail = messages.confirm_email(account, self.accounts.make_link(account.id, "verify", DAY))
        error, _ = await asyncio.gather(self.mailer.send(*mail), asyncio.sleep(self.same_time))
        if error:
            raise AppError(502, "We couldn't send the mail. Check the address, or try again later.", error)

    async def confirm(self, token: str) -> tuple[str, str]:
        """Returns the confirmed email and the mail error. Opening the link twice is fine."""
        account = self.accounts.from_link(token, "verify")
        if not account:
            raise AppError(410, OLD_LINK + " Please sign up again.")
        first = self.accounts.confirm_email(account.id)
        return account.email, await self.mailer.send(*messages.received(account)) if first else ""

    async def forgot(self, email: str, address: str) -> str:
        self._limit_mails(address, email)
        account = self.accounts.by_email(email)
        if not account or account.status != "approved":
            await asyncio.sleep(self.same_time)
            return ""
        if account.password:
            mail = messages.reset_password(account, self.accounts.make_link(account.id, "password", HOUR))
        else:      # never signed in: this link replaces the one in the welcome mail
            mail = messages.approved(account, self.accounts.make_link(account.id, "password", 7 * DAY))
        error, _ = await asyncio.gather(self.mailer.send(*mail), asyncio.sleep(self.same_time))
        return error

    async def choose_password(self, token: str, password: str) -> str:
        """Also signs in: returns the secret for the cookie."""
        account = self.accounts.from_link(token, "password")
        if not account or account.status != "approved":
            raise AppError(410, OLD_LINK + ' Use "Forgot password" to get a new one.')
        hashed = await asyncio.to_thread(hash_password, password)
        if not self.accounts.from_link(token, "password"):      # used by someone else just now
            raise AppError(410, OLD_LINK)
        self.accounts.set_password(account.id, hashed)
        return self.accounts.start_session(account.id, SESSION_SECONDS)

    def _limit_mails(self, address: str, email: str) -> None:
        self.mails_per_address.add(address)
        self.mails_per_email.add(email)
