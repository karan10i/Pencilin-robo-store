"""Files, viewing and limits, as one signed-in customer."""
import asyncio
import io
import os
import uuid
import zipfile
from pathlib import Path

import pytest

from app.core.errors import AppError
from app.repositories.accounts import DAY
from app.services import accounts, storages

MODE = os.environ["STORAGE_MODE"]
SAMPLES = Path(__file__).parent / "samples"
MB = 1_000_000


@pytest.fixture(scope="module")
def customer(client):
    lead = accounts.sign_up(f"{uuid.uuid4().hex[:8]}@example.com", "Asha", "reading")
    client.portal.call(storages.add, lead.id, 20 * MB)
    return accounts.approve(lead.id, 0.02)


@pytest.fixture
def storage(customer):
    return storages.of(customer.id, 20 * MB)


@pytest.fixture
def web(client, customer, monkeypatch):
    monkeypatch.setattr("app.core.config.ALLOWED_TYPES", AnyType())      # these tests cover every type
    client.cookies.set("session", accounts.start_session(customer.id, DAY))
    for item in client.get("/api/list").json()["items"]:
        client.delete("/api/item", params={"path": item["path"]}).raise_for_status()
    yield client
    client.cookies.clear()


class AnyType(list):
    def __contains__(self, _):
        return True


def put(web, path, data=b"x", **params):
    return web.put("/api/file", params={"path": path, **params}, content=data)


def get(web, path, **kw):
    return web.get("/api/file", params={"path": path}, **kw)


def names(web, path="/"):
    return [i["name"] for i in web.get("/api/list", params={"path": path}).json()["items"]]


def test_other_sites_cannot_post(web):
    r = web.delete("/api/item", params={"path": "/a"}, headers={"X-App": ""})
    assert r.status_code == 404                            # header present, passes the guard
    del web.headers["X-App"]
    try:
        assert web.delete("/api/item", params={"path": "/a"}).status_code == 403
    finally:
        web.headers["X-App"] = "1"


def test_round_trip_and_unusual_names(web):
    data = os.urandom(3 * MB)
    for name in ["photo.jpg", "नोट & 100% #1?.txt", "a+b 'c\".bin"]:
        assert put(web, "/My docs/" + name, data).status_code == 201
        r = get(web, "/My docs/" + name)
        assert r.content == data and r.headers["content-disposition"].startswith("attachment")
        assert name in names(web, "/My docs")
    r = get(web, "/My docs/photo.jpg", headers={"Range": "bytes=10-19"})
    assert r.status_code == 206 and r.content == data[10:20]


def test_empty_file(web):
    assert put(web, "/empty.txt", b"").status_code == 201
    assert get(web, "/empty.txt").content == b""


def test_conflicts(web):
    put(web, "/a.txt", b"old")
    assert put(web, "/a.txt", b"new").status_code == 409
    assert get(web, "/a.txt").content == b"old"
    assert put(web, "/a.txt", b"two", conflict="rename").json()["path"] == "/a (1).txt"
    assert put(web, "/a.txt", b"new", conflict="replace").status_code == 201
    assert get(web, "/a.txt").content == b"new"
    web.post("/api/folder", json={"path": "/dir"})
    assert put(web, "/dir", b"x", conflict="replace").status_code == 409
    assert web.post("/api/folder", json={"path": "/a.txt/sub"}).status_code >= 400
    assert web.post("/api/folder", json={"path": "/dir"}).status_code == 409
    assert web.post("/api/check", json={"paths": ["/a.txt", "/no.txt"]}).json() == ["/a.txt"]


def test_move_never_overwrites(web):
    put(web, "/a.txt", b"a"), put(web, "/d/b.txt", b"b")
    move = lambda a, b: web.post("/api/move", json={"path": a, "target": b}).status_code
    assert move("/a.txt", "/d/b.txt") == 409
    assert get(web, "/d/b.txt").content == b"b"
    assert move("/a.txt", "/d/a.txt") == 200 and names(web, "/d") == ["a.txt", "b.txt"]
    assert move("/d", "/d/e") == 400
    assert move("/d", "/z") == 200 and web.get("/api/folders").json() == ["/", "/z"]


def test_limit_is_enforced_and_old_file_survives(web, storage):
    assert put(web, "/big", bytes(12 * MB)).status_code == 201
    assert web.get("/api/usage").json() == {"used": 12 * MB, "limit": 20 * MB}
    assert put(web, "/big2", bytes(12 * MB)).status_code == 413
    put(web, "/keep", b"old")
    if MODE == "sftpgo":
        storage.limit = 10**12                             # skip the app's check: SFTPGo must refuse too
        try:
            assert put(web, "/keep", bytes(12 * MB), conflict="replace").status_code in (413, 502)
        finally:
            storage.limit = 20 * MB
    assert put(web, "/keep", bytes(12 * MB), conflict="replace").status_code == 413
    assert get(web, "/keep").content == b"old"
    assert names(web) == ["big", "keep"]
    web.delete("/api/item", params={"path": "/big"})
    assert web.get("/api/usage").json()["used"] == 3


def test_changes_during_an_upload(web, storage):
    """A slow upload keeps its name and space, and doesn't hold up other changes."""
    async def main_test():
        half, finish = asyncio.Event(), asyncio.Event()

        async def slow():
            yield bytes(5 * MB)
            half.set()
            await finish.wait()
            yield bytes(5 * MB)

        async def send(path, data, conflict="fail"):
            async def body():
                yield data
            return await storage.upload(path, len(data), body(), conflict)

        async def refused(work):
            with pytest.raises(AppError) as e:
                await work
            return e.value.status

        await send("/b.txt", b"b")
        video = asyncio.create_task(storage.upload("/new/a.bin", 10 * MB, slow(), "fail"))
        await half.wait()
        assert await send("/note.md", b"n") == "/note.md"
        assert await refused(storage.move("/b.txt", "/new/a.bin")) == 409
        assert await refused(storage.mkdir("/new/a.bin")) == 409
        assert await refused(send("/new/a.bin", b"x", "replace")) == 409
        assert await refused(send("/big", bytes(11 * MB))) == 413
        finish.set()
        assert await video == "/new/a.bin"
        assert not storage.uploading and await storage.used() == 10 * MB + 2
    web.portal.call(main_test)


def test_large_bodies_are_refused_before_login(client):
    assert client.post("/api/login", content=b" " * (6 * MB)).status_code == 413
    assert client.post("/api/login", content=iter([b"{}"])).status_code == 413


def test_bad_paths(web):
    for bad in ["/../x", "/a/../../x", "/a\nb", "/a\\b.txt", "/" + "x" * 216, "/"]:
        assert put(web, bad).status_code == 400, bad
    assert web.delete("/api/item", params={"path": "/"}).status_code == 400
    assert get(web, "/none").status_code == 404
    assert web.delete("/api/item", params={"path": "/none"}).status_code == 404


def view(web, path, **kw):
    return web.get("/api/view", params={"path": path}, **kw)


def test_folder_name_with_a_backslash_never_replaces_a_file(web):
    put(web, "/k/x.txt", b"mine"), put(web, "/other.txt", b"other")
    assert web.post("/api/move", json={"path": "/other.txt", "target": "/k\\x.txt"}).status_code == 400
    assert get(web, "/k/x.txt").content == b"mine" and get(web, "/other.txt").content == b"other"


def test_longest_name(web):
    assert put(web, "/" + "x" * 211 + ".txt").status_code == 201


def test_too_many_items(web, monkeypatch):
    monkeypatch.setattr("app.storage.base.MAX_ITEMS", 2)
    put(web, "/a.txt"), put(web, "/b.txt")
    assert put(web, "/c.txt").status_code == 413 and web.post("/api/folder", json={"path": "/d"}).status_code == 413


def test_queue_for_conversions(web, monkeypatch, customer):
    from app.services import preview
    put(web, "/a.csv", b"x,1"), put(web, "/bad.heic", b"not a photo")
    monkeypatch.setitem(preview.waiting, customer.id, 3)
    assert web.get("/api/sheet", params={"path": "/a.csv"}).status_code == 429
    preview.waiting.clear()

    async def twice():
        return await asyncio.gather(*(preview.sheet(customer, "/a.csv") for _ in "12"))
    first, second = web.portal.call(twice)
    assert first == second and not preview.waiting[customer.id]
    messages = [view(web, "/bad.heic").json()["detail"] for _ in "12"]
    assert "damaged" in messages[0] and "a moment ago" in messages[1]


def test_view_never_runs_code(web):
    put(web, "/x.html", b"<script>1</script>"), put(web, "/x.svg", b"<svg/>"), put(web, "/x.zip", b"z")
    for name in ["x.html", "x.svg"]:
        r = view(web, "/" + name)
        assert r.headers["content-type"].startswith("text/plain")
        assert r.headers["x-content-type-options"] == "nosniff"
    assert view(web, "/x.zip").status_code == 415


def test_view_samples(web):
    samples = SAMPLES
    for name, kind in [("Photos/Sample iPhone photo.heic", "image/jpeg"), ("Photos/Sample hills.jpg", "image/jpeg"),
                       ("Audio/Sample recorder clip.wma", "audio/mpeg"), ("Audio/Sample tune.mp3", "audio/mpeg"),
                       ("Documents/Sample letter.docx", "application/pdf"),
                       ("Documents/Sample slides.pptx", "application/pdf"),
                       ("Documents/Sample report.pdf", "application/pdf"), ("Notes/Welcome.md", "text/plain")]:
        put(web, "/" + name, (samples / name).read_bytes())
        r = view(web, "/" + name)
        assert r.status_code == 200 and r.headers["content-type"].startswith(kind), name
        assert view(web, "/" + name, headers={"Range": "bytes=0-3"}).content == r.content[:4]
    assert web.get("/api/thumb", params={"path": "/Photos/Sample iPhone photo.heic"}).content[:2] == b"\xff\xd8"
    put(web, "/e.xlsx", (samples / "Documents/Sample expenses.xlsx").read_bytes())
    sheets = web.get("/api/sheet", params={"path": "/e.xlsx"}).json()
    assert [s["name"] for s in sheets] == ["Expenses", "Totals"] and sheets[0]["rows"][1][2] == "37.50"


def test_changed_file_gets_a_new_preview(web):
    put(web, "/a.csv", b"x,1")
    assert web.get("/api/sheet", params={"path": "/a.csv"}).json()[0]["rows"] == [["x", "1"]]
    put(web, "/a.csv", b"yy,2", conflict="replace")
    assert web.get("/api/sheet", params={"path": "/a.csv"}).json()[0]["rows"] == [["yy", "2"]]


def test_damaged_file_says_so(web):
    put(web, "/bad.heic", b"not a photo")
    r = view(web, "/bad.heic")
    assert r.status_code == 422 and "download" in r.json()["detail"]


def test_mock_values(web):
    account = web.get("/api/account").json()
    assert [p["gb"] for p in account["plans"]] == [4, 8, 20, 50, 75, 100]
    put(web, "/Goa trip.md")
    r = web.post("/api/ask", json={"question": "When is my trip to Goa?"}).json()
    assert [s["name"] for s in r["sources"]] == ["Goa trip.md"]


def test_zip_of_nothing(web):
    assert web.get("/api/zip", params={"path": "/none"}).status_code == 404


def test_search_kinds_zip(web):
    put(web, "/trip/Goa beach.JPG"), put(web, "/trip/plan.md", b"hello"), put(web, "/song.mp3")
    found = lambda **p: [i["name"] for i in web.get("/api/search", params=p).json()["items"]]
    assert found(q="goa") == ["Goa beach.JPG"]
    assert found(kind="audio") == ["song.mp3"] and found(kind="note") == ["plan.md"]
    z = zipfile.ZipFile(io.BytesIO(web.get("/api/zip", params={"path": "/trip"}).content))
    assert any(n.endswith("plan.md") and z.read(n) == b"hello" for n in z.namelist())


@pytest.mark.skipif(MODE != "sftpgo", reason="only SFTPGo has tokens")
def test_expired_storage_token(web, storage):
    storage.token = "expired"
    assert web.get("/api/list").status_code == 200
    storage.token = "expired"
    assert put(web, "/after.txt", b"ok").status_code == 201
