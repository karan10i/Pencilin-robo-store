import asyncio
import smtplib
import ssl
import time
from abc import ABC, abstractmethod
from collections import deque
from email.message import EmailMessage

from ..core import config


class Mailer(ABC):
    @abstractmethod
    async def send(self, to: str, subject: str, text: str) -> str:
        """Returns "" when the mail is on its way, otherwise a sentence that says why not.
        It is an answer and not an error, because what came before the mail is already saved."""


class TestInbox(Mailer):
    """Keeps the last mails in memory instead of sending them. The page /test-inbox shows them."""
    __test__ = False      # not a test, whatever pytest thinks of the name

    def __init__(self):
        self.mails: deque[dict] = deque(maxlen=50)

    async def send(self, to: str, subject: str, text: str) -> str:
        self.mails.appendleft({"to": to, "subject": subject, "text": text, "sent": time.time()})
        return ""


class SmtpMailer(Mailer):
    async def send(self, to: str, subject: str, text: str) -> str:
        mail = EmailMessage()
        mail["From"], mail["To"], mail["Subject"] = f"{config.APP_NAME} <{config.MAIL_FROM}>", to, subject
        mail.set_content(text)
        [result] = await asyncio.gather(asyncio.to_thread(self._deliver, mail), return_exceptions=True)
        if isinstance(result, (OSError, smtplib.SMTPException)):
            return explain(result).replace(to, "this address")
        if result:
            raise result
        return ""

    @staticmethod
    def _deliver(mail: EmailMessage) -> None:
        if config.SMTP_SECURITY == "ssl":
            server = smtplib.SMTP_SSL(config.SMTP_HOST, config.SMTP_PORT, timeout=20,
                                      context=ssl.create_default_context())
        else:
            server = smtplib.SMTP(config.SMTP_HOST, config.SMTP_PORT, timeout=20)
        with server:
            if config.SMTP_SECURITY == "starttls":
                server.starttls(context=ssl.create_default_context())
            if config.SMTP_USER:
                server.login(config.SMTP_USER, config.SMTP_PASSWORD)
            server.send_message(mail)


def explain(error: BaseException) -> str:
    if isinstance(error, smtplib.SMTPRecipientsRefused):
        code, answer = next(iter(error.recipients.values()))
        return f"The mail server refused this address: {code} {_text(answer)}."
    if isinstance(error, smtplib.SMTPAuthenticationError):
        return "The mail server refused our sign-in. Check SMTP_USER and SMTP_PASSWORD."
    if isinstance(error, smtplib.SMTPResponseException):
        return f"The mail server answered: {error.smtp_code} {_text(error.smtp_error)}."
    return f"The mail server can't be reached ({type(error).__name__})."


def _text(answer: bytes | str) -> str:
    answer = answer.decode(errors="replace") if isinstance(answer, bytes) else answer
    return " ".join(answer.split())[:200].rstrip(".")
