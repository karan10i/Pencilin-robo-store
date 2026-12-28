"""What the app does. Each API call uses one method of one of these. They are made here, once,
and are handed the parts they need: accounts (database), storages (files), previews, mailer."""
from .. import mail, storage
from ..core import config
from ..previews import Previews
from ..repositories.accounts import Accounts
from .access import AccessService
from .ask import AskService
from .files import FileService
from .leads import LeadService
from .plan import PlanService
from .preview import PreviewService
from .sessions import SessionService

accounts = Accounts(config.DATA_DIR / "app.db")
storages = storage.create()
mailer = mail.create()

sessions = SessionService(accounts)
access = AccessService(accounts, mailer)
leads = LeadService(accounts, storages, mailer)
files = FileService(storages)
preview = PreviewService(storages, Previews(config.CACHE_DIR, config.CACHE_BYTES))
plan = PlanService()
ask = AskService(storages)


async def close() -> None:
    await storages.close()
    accounts.close()
