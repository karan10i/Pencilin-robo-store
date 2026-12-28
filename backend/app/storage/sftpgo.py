"""The real storage. Each customer is an SFTPGo user with a size limit and an own encryption key."""
import asyncio
import posixpath
import time
from collections.abc import AsyncIterator

import httpx

from ..core.errors import GONE, AppError
from ..core.security import key_for
from .base import FULL, Entry, Opened, Storage, Storages

API = "/api/v2/user"
TOKEN_AGE = 600          # SFTPGo tokens last 20 minutes
INDEX_AGE = 300          # re-read the whole tree at most this often


APP_ADMIN = "webapp"
ENCRYPTED_FOLDER = 4     # SFTPGo's number for a local folder with encrypted files


def app_admin_password() -> str:
    return key_for("sftpgo admin")


BUSY = (503, "The storage is busy. Try again in a moment.")


def user_name(owner: str) -> str:
    return "customer-" + owner


def user_password(owner: str) -> str:
    return key_for("sftpgo password " + owner)


def refusal(status: int) -> AppError:
    known = {
        403: BUSY,      # too many downloads at once
        404: GONE,
        413: FULL,
        416: (416, "That part of the file doesn't exist."),
        429: BUSY,
    }
    return AppError(*known.get(status, (502, "The storage couldn't do that.")), f"SFTPGo answered {status}")


class SftpgoStorage(Storage):
    def __init__(self, owner: str, url: str, limit: int):
        super().__init__(owner, limit)
        self.auth = (user_name(owner), user_password(owner))
        self.http = httpx.AsyncClient(base_url=url + API, trust_env=False,
                                      timeout=httpx.Timeout(300, connect=5))
        self.token, self.token_time = "", 0.0
        self.token_lock = asyncio.Lock()
        self.index: dict[str, Entry] = {}
        self.index_time: float | None = None
        self.index_lock = asyncio.Lock()
        self.changes = 0

    async def close(self):
        await self.http.aclose()

    # --- requests -----------------------------------------------------------------------

    async def _login(self, stale: str | None = None) -> str:
        async with self.token_lock:
            old = time.monotonic() - self.token_time > TOKEN_AGE
            if not self.token or old or self.token == stale:
                r = await self.http.get("/token", auth=self.auth)
                if r.status_code != 200:
                    raise AppError(502, "The app can't sign in to the storage.")
                self.token, self.token_time = r.json()["access_token"], time.monotonic()
            return self.token

    async def _send(self, method: str, url: str, *, headers=None, accept=0, **kw) -> httpx.Response:
        """Send a request and return the open response. The caller closes it.
        Refusals raise, except for the status `accept`."""
        token = await self._login()
        for last in (False, True):
            r = await self.http.send(self.http.build_request(
                method, url, headers={**(headers or {}), "Authorization": f"Bearer {token}",
                                      "Accept-Encoding": "identity"}, **kw), stream=True)
            if r.status_code < 400 or r.status_code == accept:
                return r
            await r.aclose()
            if r.status_code != 401 or last:
                raise refusal(r.status_code)
            token = await self._login(stale=token)

    async def _call(self, method: str, url: str, **kw) -> httpx.Response:
        r = await self._send(method, url, **kw)
        try:
            await r.aread()
        finally:
            await r.aclose()
        return r

    # --- reading ------------------------------------------------------------------------

    async def _list(self, path: str) -> list[Entry] | None:
        r = await self._call("GET", "/dirs", params={"path": path}, accept=404)
        if r.status_code == 404:
            return None
        return [{"name": e["name"], "path": posixpath.join(path, e["name"]),
                 "dir": bool(e["mode"] >> 31 & 1), "size": e.get("size", 0),
                 "modified": e["last_modified"]} for e in r.json()]

    async def tree(self) -> dict[str, Entry]:
        """Every file and folder by path, kept in memory for search and the space meter."""
        async with self.index_lock:
            for _ in range(3):
                if self.index_time and time.monotonic() - self.index_time < INDEX_AGE:
                    break
                before, found, todo = self.changes, {}, ["/"]
                while todo:
                    for e in await self._list(todo.pop()) or []:      # None: deleted meanwhile
                        found[e["path"]] = e
                        if e["dir"]:
                            todo.append(e["path"])
                self.index = found
                if self.changes == before:       # otherwise something changed: read again
                    self.index_time = time.monotonic()
                    break
            return self.index

    async def open(self, path: str, byte_range: str | None = None) -> Opened:
        return self._opened(await self._send("GET", "/files", params={"path": path},
                                             headers={"Range": byte_range} if byte_range else None))

    async def zip(self, path: str) -> Opened:
        return self._opened(await self._send("POST", "/streamzip", json=[path]))

    @staticmethod
    def _opened(r: httpx.Response) -> Opened:
        keep = ("content-length", "content-range", "accept-ranges", "last-modified")
        return Opened(r.status_code, {h: r.headers[h] for h in keep if h in r.headers},
                      r.aiter_raw(), r.aclose)

    # --- changing -----------------------------------------------------------------------

    async def _mkdir(self, path: str) -> None:
        await self._call("POST", "/dirs", params={"path": path})
        await self._note(path)

    async def _delete(self, entry: Entry) -> None:
        path = entry["path"]
        await self._call("DELETE", "/dirs" if entry["dir"] else "/files", params={"path": path})
        self.changes += 1
        for p in [p for p in self.index if (p + "/").startswith(path + "/")]:
            del self.index[p]

    async def _move(self, path: str, target: str) -> None:
        # SFTPGo replaces an existing target without asking. Storage.move() has checked it.
        await self._call("POST", "/file-actions/move", params={"path": path, "target": target})
        self.changes += 1
        self.index_time = None

    async def _write(self, path: str, size: int, body: AsyncIterator[bytes]) -> None:
        # The body can be sent only once, so there is no second try with a new token.
        # upload() has just listed the folder, which renewed the token if needed.
        token = await self._login()
        r = await self.http.post("/files/upload", content=body,
                                 params={"path": path, "mkdir_parents": "true"},
                                 headers={"Authorization": f"Bearer {token}",
                                          "Content-Type": "application/octet-stream",
                                          "Content-Length": str(size)})
        if r.status_code >= 400:
            raise refusal(r.status_code)
        await self._note(path)

    async def _note(self, path: str) -> None:
        """Add a new or changed file to the index, with any folders made on the way."""
        self.changes += 1
        self.index.pop(path, None)
        while path != "/" and path not in self.index:
            if entry := await self.find(path):
                self.index[path] = entry
            path = posixpath.dirname(path)


class SftpgoStorages(Storages):
    def __init__(self, url: str):
        super().__init__()
        self.url = url

    async def add(self, owner: str, limit: int) -> None:
        user = {"username": user_name(owner), "password": user_password(owner), "status": 1,
                "permissions": {"/": ["*"]}, "quota_size": limit,
                # Storage.upload() keeps parallel uploads within the limit, so many sessions are fine.
                "max_sessions": 20,
                "filesystem": {"provider": ENCRYPTED_FOLDER, "cryptconfig": {"passphrase": {
                    "status": "Plain", "payload": key_for("files " + owner)}}}}
        async with httpx.AsyncClient(base_url=self.url + "/api/v2", trust_env=False, timeout=30) as http:
            r = await http.get("/token", auth=(APP_ADMIN, app_admin_password()))
            r.raise_for_status()
            http.headers["Authorization"] = "Bearer " + r.json()["access_token"]
            if (await http.get(f"/users/{user['username']}")).status_code == 200:
                return      # an earlier try got this far
            (await http.post("/users", json=user)).raise_for_status()

    def _open(self, owner: str, limit: int) -> Storage:
        return SftpgoStorage(owner, self.url, limit)
