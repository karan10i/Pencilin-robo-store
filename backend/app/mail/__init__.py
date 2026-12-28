"""Sending mail. create() picks the real mail server, or the test inbox while trying things out."""
from ..core import config
from .mailer import Mailer, SmtpMailer, TestInbox

__all__ = ["Mailer", "TestInbox", "create"]


def create() -> Mailer:
    return TestInbox() if config.TEST_MAIL else SmtpMailer()
