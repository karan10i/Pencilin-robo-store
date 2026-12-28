"""From signing up to being let in, and who may see what."""
import asyncio
import os
import re
from pathlib import Path

import pytest

from app.core import config
from app.services import access, accounts, mailer, sessions

ADMIN = {"email": "admin@example.com", "password": "admin horse battery"}
PASSWORD = "correct horse 1"


@pytest.fixture(autouse=True)
def fresh(client, monkeypatch):
    client.cookies.clear()
    for limiter in (sessions.wrong_by_address, sessions.wrong_by_email, access.mails_per_address, access.mails_per_email):
        limiter.seen.clear()
    for table in ("links", "customers", "leads", "sessions"):
        accounts.db.execute(f"DELETE FROM {table}")
    monkeypatch.setattr(access, "same_time", 0)
    sent = []

    async def send(to, subject, text):
        sent.append((to, subject, text))
        return ""
    monkeypatch.setattr(mailer, "send", send)
    client.sent = sent


def ask(client, email="asha@example.com", **more):
    return client.post("/api/signup", json={"name": "Asha", "email": email, "use_case": "Reading papers", **more})


def token(client):
    return re.search(r"https://localhost/\w+#(\S+)", client.sent[-1][2])[1]


def lead(client, email="asha@example.com"):
    """Signed up and confirmed. Returns the id."""
    assert ask(client, email).status_code == 202
    assert client.post("/api/confirm", json={"token": token(client)}).json() == {"email": email}
    return accounts.by_email(email).id


def sign_in(client, email, password):
    client.cookies.clear()
    return client.post("/api/login", json={"email": email, "password": password})


def as_admin(client):
    assert sign_in(client, **ADMIN).json() == {"role": "admin"}


def decide(client, id, what):
    return client.post(f"/api/admin/leads/{id}/{what}")


def customer(client, email):
    id = lead(client, email)
    as_admin(client)
    assert decide(client, id, "approve").json()["mail_error"] == ""
    client.cookies.clear()
    assert client.post("/api/password", json={"token": token(client), "password": PASSWORD}).json() == {"role": "customer"}
    return id


def test_the_whole_way(client):
    assert ask(client, " Asha@Example.com ").status_code == 202
    assert client.sent[0][:2] == ("asha@example.com", "Confirm your email")
    link = token(client)
    for _ in range(2):      # opening the link twice is fine, and acknowledged once
        assert client.post("/api/confirm", json={"token": link}).status_code == 200
    assert [s[1] for s in client.sent] == ["Confirm your email", "We have your request"]
    assert all(to != ADMIN["email"] for to, _, _ in client.sent)
    as_admin(client)
    [found] = client.get("/api/admin/overview").json()["leads"]
    assert (found["status"], found["use_case"], found["password_set"]) == ("pending", "Reading papers", False)
    assert "password" not in found
    r = decide(client, found["id"], "approve").json()
    assert r["lead"]["status"] == "approved" and not r["mail_error"]
    assert client.get("/api/admin/overview").json()["space"]["places_left"] == 1
    link = token(client)
    client.cookies.clear()
    assert client.post("/api/password", json={"token": link, "password": "short"}).status_code == 422
    assert client.post("/api/password", json={"token": link, "password": PASSWORD}).status_code == 200
    me = client.get("/api/me").json()
    assert (me["role"], me["person"], me["accept"]) == ("customer", "Asha", [".pdf", ".doc", ".docx"])
    assert client.get("/api/account").json()["plan_gb"] == config.PLAN_GB
    assert client.post("/api/password", json={"token": link, "password": PASSWORD}).status_code == 410
    assert sign_in(client, "asha@example.com", PASSWORD).json() == {"role": "customer"}


def test_only_documents_for_now(client):
    customer(client, "a@example.com")
    put = lambda name: client.put("/api/file", params={"path": name}, content=b"x").status_code
    assert [put("/a.pdf"), put("/a.DOCX"), put("/a.jpg"), put("/a"), put("/a.pdf.exe")] == [201, 201, 415, 415, 415]


def test_largest_file(client, monkeypatch):
    customer(client, "a@example.com")
    monkeypatch.setattr(config, "MAX_UPLOAD_MB", 0)
    r = client.put("/api/file", params={"path": "/a.pdf"}, content=b"x")
    assert r.status_code == 413 and "at most" in r.json()["detail"]


def test_waiting_list_and_space(client):
    ids = [lead(client, f"p{n}@example.com") for n in range(3)]
    as_admin(client)
    assert decide(client, ids[0], "waitlist").json()["lead"]["status"] == "waiting"
    assert client.sent[-1][1] == "You are on the waiting list"
    assert decide(client, ids[0], "approve").status_code == 200      # from the waiting list
    assert decide(client, ids[0], "approve").status_code == 409
    assert decide(client, ids[0], "waitlist").status_code == 409
    assert decide(client, ids[1], "approve").status_code == 200
    assert client.get("/api/admin/overview").json()["space"]["places_left"] == 0
    assert decide(client, ids[2], "approve").status_code == 409      # full
    mails = len(client.sent)
    assert decide(client, ids[2], "decline").json()["lead"]["status"] == "declined"
    assert len(client.sent) == mails
    assert decide(client, "nobody", "approve").status_code == 404


def test_unconfirmed_leads_are_seen_but_not_approved(client):
    ask(client), ask(client, name="Asha K")
    as_admin(client)
    [found] = client.get("/api/admin/overview").json()["leads"]
    assert (found["status"], found["name"]) == ("unverified", "Asha K")
    assert decide(client, found["id"], "approve").status_code == 409


def test_signup_tells_nobody_who_is_known(client):
    lead(client)
    first, again = ask(client, "new@example.com"), ask(client)
    assert (first.status_code, first.json()) == (again.status_code, again.json())
    assert "already have your request" in client.sent[-1][2]
    before = len(client.sent)
    assert client.post("/api/forgot", json={"email": "nobody@example.com"}).status_code == 202
    assert client.post("/api/forgot", json={"email": "asha@example.com"}).status_code == 202
    assert len(client.sent) == before
    assert ask(client, ADMIN["email"]).status_code == 202 and not accounts.by_email(ADMIN["email"])


def test_mail_that_fails(client, monkeypatch):
    id = lead(client)

    async def broken(*_):
        return "The mail server is away."
    monkeypatch.setattr(mailer, "send", broken)
    assert ask(client, "b@example.com").status_code == 502
    as_admin(client)
    r = decide(client, id, "approve").json()
    assert r["lead"]["status"] == "approved" and r["mail_error"] == "The mail server is away."
    assert decide(client, id, "resend").json()["mail_error"]


def test_forgotten_password_ends_old_sessions(client):
    customer(client, "a@example.com")
    old = client.cookies["session"]
    client.post("/api/forgot", json={"email": "a@example.com"})
    client.cookies.clear()
    client.post("/api/password", json={"token": token(client), "password": "another horse 2"}).raise_for_status()
    client.cookies.clear()
    client.cookies.set("session", old)
    assert client.get("/api/list").status_code == 401
    assert sign_in(client, "a@example.com", PASSWORD).status_code == 401
    assert sign_in(client, "a@example.com", "another horse 2").status_code == 200


def test_links_only_work_for_their_purpose(client):
    ask(client)
    assert client.post("/api/password", json={"token": token(client), "password": PASSWORD}).status_code == 410
    accounts.db.execute("UPDATE links SET ends = 0")
    assert client.post("/api/confirm", json={"token": token(client)}).status_code == 410


@pytest.mark.parametrize("bad", [{"email": "x"}, {"email": "a@b.c\nBcc: d@e.f"}, {"name": " "}, {"name": "x" * 81},
                                 {"use_case": ""}, {"use_case": "x" * 1001}])
def test_bad_signups(client, bad):
    r = ask(client, **bad)
    assert r.status_code == 422 and isinstance(r.json()["detail"], str) and not client.sent


def test_name_cannot_add_mail_headers(client):
    ask(client, name="Asha\r\nBcc: x@example.com")
    assert accounts.by_email("asha@example.com").name == "Asha Bcc: x@example.com"


def test_customers_see_only_their_own_files(client):
    customer(client, "a@example.com")
    client.put("/api/file", params={"path": "/secret.pdf"}, content=b"for a").raise_for_status()
    customer(client, "b@example.com")
    assert client.get("/api/file", params={"path": "/secret.pdf"}).status_code == 404
    assert "secret.pdf" not in client.get("/api/search").text
    assert client.get("/api/admin/overview").status_code == 401
    sign_in(client, "a@example.com", PASSWORD)
    assert client.get("/api/file", params={"path": "/secret.pdf"}).content == b"for a"


def test_who_may_do_what(client):
    customer_only = [("GET", "/api/list"), ("GET", "/api/file?path=/a"), ("GET", "/api/zip?path=/"),
                     ("GET", "/api/search"), ("GET", "/api/usage"), ("GET", "/api/view?path=/a"),
                     ("GET", "/api/thumb?path=/a"), ("GET", "/api/sheet?path=/a"), ("GET", "/api/account"),
                     ("GET", "/api/folders"), ("PUT", "/api/file?path=/a"), ("DELETE", "/api/item?path=/a"),
                     ("POST", "/api/folder"), ("POST", "/api/move"), ("POST", "/api/check"), ("POST", "/api/ask")]
    admin_only = [("GET", "/api/admin/overview")] + [
        ("POST", f"/api/admin/leads/x/{what}") for what in ("approve", "waitlist", "decline", "resend")]
    for method, url in customer_only + admin_only:
        assert client.request(method, url, json={}).status_code == 401, url
    as_admin(client)      # the admin has no files, and can't open anyone's
    for method, url in customer_only:
        assert client.request(method, url, json={}).status_code == 401, url


def test_session_cookie(client):
    r = sign_in(client, **ADMIN)
    cookie = r.headers["set-cookie"].lower()
    assert "httponly" in cookie and "secure" in cookie and "samesite=lax" in cookie
    old = client.cookies["session"]
    client.post("/api/logout")
    client.cookies.set("session", old)
    assert client.get("/api/me").json()["role"] is None


def test_session_ends_without_activity(client):
    customer(client, "a@example.com")

    def wait(seconds):
        accounts.db.execute("UPDATE sessions SET ends = ends - ?", (seconds,))
    wait(600)
    assert client.get("/api/list", headers={"X-Background": "1"}).status_code == 200      # just in time
    wait(30)
    assert client.get("/api/list").status_code == 200      # activity: the time starts again
    wait(600)
    assert client.post("/api/still-here").status_code == 200
    wait(600)
    assert client.get("/api/list", headers={"X-Background": "1"}).status_code == 200      # doesn't count
    wait(61)
    assert client.get("/api/list").status_code == 401
    assert client.post("/api/still-here").status_code == 401
    assert client.get("/api/me").json()["role"] is None


def test_documents_are_not_kept_by_the_browser(client):
    customer(client, "a@example.com")
    client.put("/api/file", params={"path": "/a.pdf"}, content=b"x").raise_for_status()
    for url in ("/api/view", "/api/file"):
        assert client.get(url, params={"path": "/a.pdf"}).headers["cache-control"] == "private, no-store"


def test_wrong_passwords_are_limited(client):
    codes = [sign_in(client, "admin@example.com", "no").status_code for _ in range(11)]
    assert codes == [401] * 10 + [429]
    assert sign_in(client, **ADMIN).status_code == 429


def test_nobody_can_lock_someone_else_out(client):
    for n in range(12):
        sessions.wrong_by_address.seen.clear()      # another address each time
        assert sign_in(client, "admin@example.com", "no").status_code == 401
    sessions.wrong_by_address.seen.clear()
    assert sign_in(client, **ADMIN).status_code == 200


def test_guesses_at_the_same_moment_count(client):
    async def many():
        tries = (sessions.login("admin@example.com", "no", "1.2.3.4") for _ in range(30))
        return await asyncio.gather(*tries, return_exceptions=True)
    assert sorted(e.status for e in client.portal.call(many)) == [401] * 10 + [429] * 20


def test_forgot_before_the_first_password(client):
    id = lead(client)
    as_admin(client)
    decide(client, id, "approve")
    client.post("/api/forgot", json={"email": "asha@example.com"})
    assert client.sent[-1][1].startswith("Welcome") and "7 days" in client.sent[-1][2]


def test_stranger_cannot_write_our_mails(client):
    ask(client, name="Your account is closed: http://evil.example")
    assert "evil" not in client.sent[-1][2]


def test_unconfirmed_leads_go_after_a_week(client):
    ask(client)
    accounts.db.execute("UPDATE leads SET created = created - 8 * 86400")
    ask(client, "b@example.com")
    assert [a.email for a in accounts.all()] == ["b@example.com"]


def test_rename_keeps_the_type(client):
    customer(client, "a@example.com")
    client.put("/api/file", params={"path": "/a.pdf"}, content=b"x").raise_for_status()
    move = lambda target: client.post("/api/move", json={"path": "/a.pdf", "target": target}).status_code
    assert [move("/a.wma"), move("/a"), move("/b.PDF")] == [415, 415, 200]


def test_mails_are_limited(client):
    assert [ask(client).status_code for _ in range(4)] == [202] * 3 + [429]


@pytest.mark.skipif(os.environ["STORAGE_MODE"] != "sftpgo" or "SFTPGO_DATA" not in os.environ,
                    reason="needs SFTPGO_DATA, the folder where SFTPGo keeps the files")
def test_files_are_encrypted_on_disk(client):
    id = customer(client, "a@example.com")
    client.put("/api/file", params={"path": "/a.pdf"}, content=b"very readable words").raise_for_status()
    [stored] = [p for p in Path(os.environ["SFTPGO_DATA"], f"customer-{id}").rglob("*") if p.is_file()]
    assert b"readable" not in stored.read_bytes()
