"""The admin page: the leads, and what is decided about them."""
import asyncio

from ..core import config
from ..core.errors import AppError
from ..mail import Mailer, messages
from ..repositories.accounts import DAY, Account, Accounts
from ..storage import Storages


def show(account: Account) -> dict:
    return {"id": account.id, "email": account.email, "name": account.name, "use_case": account.use_case,
            "status": account.status, "created": account.created, "decided": account.decided,
            "plan_gb": account.plan_gb, "password_set": bool(account.password)}


class LeadService:
    """Every decision returns the lead and the mail error: the decision is saved even if its mail fails."""

    def __init__(self, accounts: Accounts, storages: Storages, mailer: Mailer):
        self.accounts, self.storages, self.mailer = accounts, storages, mailer
        self.approving = asyncio.Lock()      # so two approvals can't both take the last space

    async def overview(self) -> dict:
        sold = self.accounts.sold_gb()
        return {"space": {"sold_gb": sold, "total_gb": config.POOL_GB, "plan_gb": config.PLAN_GB,
                          "places_left": max(0, int((config.POOL_GB - sold) // config.PLAN_GB))},
                "leads": [show(a) for a in self.accounts.all()]}

    async def approve(self, id: str) -> dict:
        async with self.approving:
            account = self._find(id)
            if account.status == "approved":
                raise AppError(409, "This request is already approved.")
            if self.accounts.sold_gb() + config.PLAN_GB > config.POOL_GB:
                raise AppError(409, "No space is left. Put this person on the waiting list.")
            await self.storages.add(account.id, int(config.PLAN_GB * config.GB))
            account = self.accounts.approve(id, config.PLAN_GB)
        return await self._mail_password_link(account)

    async def waitlist(self, id: str) -> dict:
        if self._find(id).status not in ("pending", "declined"):
            raise AppError(409, "Only a new or declined request can go on the waiting list.")
        account = self.accounts.decide(id, "waiting")
        return {"lead": show(account), "mail_error": await self.mailer.send(*messages.waiting(account))}

    async def decline(self, id: str) -> dict:
        """Sends no mail."""
        if self._find(id).status not in ("pending", "waiting"):
            raise AppError(409, "Only an open request can be declined.")
        return {"lead": show(self.accounts.decide(id, "declined")), "mail_error": ""}

    async def resend(self, id: str) -> dict:
        """Mail the password link again, for example when the first mail got lost."""
        account = self._find(id)
        if account.status != "approved" or account.password:
            raise AppError(409, "This person doesn't need a new link.")
        return await self._mail_password_link(account)

    async def _mail_password_link(self, account: Account) -> dict:
        link = self.accounts.make_link(account.id, "password", 7 * DAY)
        return {"lead": show(account), "mail_error": await self.mailer.send(*messages.approved(account, link))}

    def _find(self, id: str) -> Account:
        account = self.accounts.get(id)
        if not account:
            raise AppError(404, "That request no longer exists.")
        if account.status == "unverified":
            raise AppError(409, "This person hasn't confirmed their email yet.")
        return account
