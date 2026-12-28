"""The one place that catches errors and writes the log."""
import ast
import asyncio
import errno
import os
import smtplib
import subprocess
import sys
from datetime import date, timedelta
from pathlib import Path

import httpx
import pytest

from app import services
from app.api import responses
from app.core import config, logs
from app.mail.mailer import SmtpMailer, TestInbox

APP = Path(__file__).parent.parent / "app"


def last_line():
    return (config.LOG_DIR / "log.txt").read_text().splitlines()[-1]


def test_errors_are_caught_only_in_the_api_layer():
    catching = [file.relative_to(APP).as_posix() for file in APP.rglob("*.py")
                if any(isinstance(node, ast.ExceptHandler) for node in ast.walk(ast.parse(file.read_text())))]
    assert sorted(catching) == ["api/responses.py", "api/route.py", "setup_sftpgo.py"]      # the last is a command, not the app


@pytest.mark.parametrize("error,status", [
    (httpx.ConnectError("x"), 502), (FileNotFoundError(), 404), (FileExistsError(), 409), (TimeoutError(), 408),
    (OSError(errno.ENOSPC, "full"), 507), (ZeroDivisionError("secret"), 500)])
def test_every_error_gets_an_answer(client, monkeypatch, error, status):
    async def broken(*_):
        raise error
    monkeypatch.setattr(services.sessions, "me", broken)
    r = client.get("/api/me")
    assert r.status_code == status and "secret" not in r.text
    log = (config.LOG_DIR / "log.txt").read_text()
    assert f"GET /api/me {status}" in log and ("ZeroDivisionError" in log or status != 500)


def test_log_holds_nothing_private(client):
    client.cookies.clear()
    client.post("/api/login", json={"email": "who@example.com", "password": "my secret word"})
    assert "POST /api/login 401" in last_line()
    client.get("/api/file", params={"path": "/diary.pdf"})
    assert "GET /api/file 401" in last_line()
    log = (config.LOG_DIR / "log.txt").read_text()
    assert not any(word in log for word in ("who@", "secret word", "diary"))


def test_log_file_that_was_deleted(client):
    (config.LOG_DIR / "log.txt").unlink()
    assert client.get("/api/me").status_code == 200 and "GET /api/me 200" in last_line()


def test_broken_download_is_logged():
    async def chunks():
        yield b"half"
        raise ConnectionError
    async def read():
        return [chunk async for chunk in responses.logged(chunks())]
    with pytest.raises(ConnectionError):
        asyncio.run(read())
    assert "ConnectionError" in last_line()


def test_long_address(client):
    assert client.get("/" + "x" * 3000).status_code in (200, 404)


def test_refuses_to_start_unprotected():
    env = {**os.environ, "SITE_URL": "https://site.example", "STORAGE_MODE": "mock"}
    r = subprocess.run([sys.executable, "-c", "import app.core.config"], env=env, capture_output=True, text=True)
    assert r.returncode and "encrypt" in r.stderr


def test_a_file_for_each_day(tmp_path, monkeypatch):
    today = date.today()
    yesterday = today - timedelta(days=1)
    for days in (6, 7, 8, 30):
        (tmp_path / f"{today - timedelta(days=days)}_log.txt").write_text("old")
    (tmp_path / "log.txt").write_text("from yesterday\n")
    os.utime(tmp_path / "log.txt", (0, (tmp_path / "log.txt").stat().st_mtime - 24 * 3600))
    handler = logs.DailyFile(tmp_path)
    handler.handle(logs.log.makeRecord("app", 20, "", 0, "hello", (), None))
    assert (tmp_path / f"{yesterday}_log.txt").read_text() == "from yesterday\n"
    assert (tmp_path / "log.txt").read_text().endswith("INFO hello\n")
    kept = sorted(f.name for f in tmp_path.iterdir())
    assert kept == sorted(["log.txt"] + [f"{today - timedelta(days=d)}_log.txt" for d in (1, 6, 7)])
    monkeypatch.setattr(logs, "MAX_BYTES", 10)
    handler.handle(logs.log.makeRecord("app", 20, "", 0, "too much", (), None))
    assert "too much" not in (tmp_path / "log.txt").read_text()
    handler.close()


@pytest.mark.parametrize("error,says", [
    (None, ""), (ConnectionRefusedError(), "can't be reached"),
    (smtplib.SMTPAuthenticationError(535, b"no"), "sign-in"),
    (smtplib.SMTPRecipientsRefused({"a@example.com": (550, b"No a@example.com here")}), "550 No this address here."),
    (smtplib.SMTPDataError(451, b"slow down"), "451 slow down.")])
def test_mail_errors_are_sentences(monkeypatch, error, says):
    def deliver(_):
        if error:
            raise error
    monkeypatch.setattr(SmtpMailer, "_deliver", staticmethod(deliver))
    answer = asyncio.run(SmtpMailer().send("a@example.com", "Hi", "text"))
    assert says in answer and "a@example.com" not in answer and (answer == "" or answer.endswith("."))


@pytest.mark.skipif(not config.TEST_MAIL, reason="mails are really sent in this mode")
def test_inbox_instead_of_sending(client):
    assert client.get("/api/me").json()["test_mail"] is True
    asyncio.run(TestInbox.send(services.mailer, "a@example.com", "Hi", "text"))
    assert client.get("/api/test-mails").json()[0]["subject"] == "Hi"


@pytest.mark.skipif(config.TEST_MAIL, reason="only without a real mail server")
def test_no_inbox_on_a_real_server(client):
    assert client.get("/api/test-mails").status_code == 404 and not client.get("/api/me").json()["test_mail"]
