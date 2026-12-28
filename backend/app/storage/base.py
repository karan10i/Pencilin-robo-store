"""What a storage does. Storage holds the rules every storage shares; folder.py and sftpgo.py
only do the reading and writing. To add another storage, fill in the abstract methods."""
import asyncio
import posixpath
import unicodedata
from abc import ABC, abstractmethod
from collections.abc import AsyncIterator, Awaitable, Callable
from dataclasses import dataclass
from typing import Literal, TypedDict

from ..core.errors import GONE, TAKEN, AppError

MAX_NAME = 215           # bytes. SFTPGo adds 36 while it writes a file, and a disk takes 255.
MAX_ITEMS = 10_000       # files and folders of one customer
STALL_SECONDS = 60       # give up on an upload that sends nothing for this long

# What to do when the name is taken: refuse, overwrite, or save as "name (1)".
Conflict = Literal["fail", "replace", "rename"]


FULL = (413, "There isn't enough space left in your plan.")
BUSY = (409, "A file is still being uploaded there. Try again when it's done.")


class Entry(TypedDict):
    name: str
    path: str           # absolute, such as "/Trips/plan.md"
    dir: bool
    size: int           # bytes, 0 for a folder
    modified: str       # ISO date


@dataclass
class Opened:
    """An open file: its headers and its bytes. Close it when done."""
    status: int
    headers: dict[str, str]
    chunks: AsyncIterator[bytes]
    close: Callable[[], Awaitable[None]]


def clean_path(path: str) -> str:
    """Return an absolute path, or refuse it. Every path from outside goes through here."""
    parts = [p for p in path.split("/") if p]
    for part in parts:
        # Control characters, and halves of a letter (surrogates), can't be in a file name.
        # SFTPGo would take a \ for a /, and put the file somewhere else.
        if part in (".", "..") or any(c == "\\" or unicodedata.category(c) in ("Cc", "Cs") for c in part):
            raise AppError(400, "That name can't be used.")
        if len(part.encode()) > MAX_NAME:
            raise AppError(400, "That name is too long.")
    return "/" + "/".join(parts)


class Storage(ABC):
    """One user's files. Paths have been through clean_path()."""

    def __init__(self, owner: str, limit: int):
        self.owner = owner                       # the account's id
        self.limit = limit                       # bytes
        self.uploading: dict[str, int] = {}      # names and sizes promised to running uploads
        self.changing = asyncio.Lock()           # held while names are checked and changed

    # --- for each storage to fill in ----------------------------------------------------

    @abstractmethod
    async def _list(self, path: str) -> list[Entry] | None:
        """What is in a folder, or None if there is no such folder."""

    @abstractmethod
    async def tree(self) -> dict[str, Entry]:
        """Every file and folder, by path."""

    @abstractmethod
    async def open(self, path: str, byte_range: str | None = None) -> Opened:
        """byte_range is an HTTP Range header, such as "bytes=0-99"."""

    @abstractmethod
    async def zip(self, path: str) -> Opened: ...

    @abstractmethod
    async def close(self) -> None: ...

    @abstractmethod
    async def _mkdir(self, path: str) -> None: ...

    @abstractmethod
    async def _delete(self, entry: Entry) -> None: ...

    @abstractmethod
    async def _move(self, path: str, target: str) -> None: ...

    @abstractmethod
    async def _write(self, path: str, size: int, body: AsyncIterator[bytes]) -> None:
        """Save a file and any missing folders. If it fails, an older file must survive."""

    # --- shared -------------------------------------------------------------------------

    async def list(self, path: str) -> list[Entry]:
        entries = await self._list(path)
        if entries is None:
            raise AppError(*GONE)
        return entries

    async def find(self, path: str) -> Entry | None:
        entries = await self._list(posixpath.dirname(path)) or []
        return next((e for e in entries if e["path"] == path), None)

    async def used(self) -> int:
        return sum(e["size"] for e in (await self.tree()).values())

    async def mkdir(self, path: str) -> None:
        async with self.changing:
            await self._must_be_free(path)
            await self._must_have_room()
            await self._mkdir(path)

    async def delete(self, path: str) -> None:
        async with self.changing:
            await self._delete(await self._must_exist(path))

    async def move(self, path: str, target: str) -> None:
        if (target + "/").startswith(path + "/"):
            raise AppError(400, "A folder can't be moved into itself.")
        async with self.changing:
            await self._must_exist(path)
            await self._must_be_free(target)
            await self._move(path, target)

    async def upload(self, path: str, size: int, body: AsyncIterator[bytes], conflict: Conflict) -> str:
        """Store a file and return the path it got."""
        async with self.changing:
            old = await self.find(path)
            if conflict == "rename" and (old or path in self.uploading):
                path, old = await self._free_name(path), None
            if conflict == "replace" and old and not old["dir"] and path not in self.uploading:
                available = old["size"]
            else:
                await self._must_be_free(path)
                available = 0
            await self._must_have_room()
            available += self.limit - await self.used() - sum(self.uploading.values())
            if size > available:
                raise AppError(*FULL)
            self.uploading[path] = size
        try:
            await self._write(path, size, steady(body))
        finally:
            del self.uploading[path]
        return path

    def _refuse_if_uploading(self, path: str) -> None:
        if any((p + "/").startswith(path + "/") for p in self.uploading):
            raise AppError(*BUSY)

    async def _must_exist(self, path: str) -> Entry:
        if path == "/":
            raise AppError(400, "The main folder can't be changed.")
        self._refuse_if_uploading(path)
        entry = await self.find(path)
        if not entry:
            raise AppError(*GONE)
        return entry

    async def _must_be_free(self, path: str) -> None:
        if path == "/":
            raise AppError(400, "It needs a name.")
        self._refuse_if_uploading(path)
        if await self.find(path):
            raise AppError(*TAKEN)

    async def _must_have_room(self) -> None:
        if len(await self.tree()) + len(self.uploading) >= MAX_ITEMS:
            raise AppError(413, f"You can keep at most {MAX_ITEMS:,} files and folders.")

    async def _free_name(self, path: str) -> str:
        """"plan.md" becomes "plan (1).md", or the next number that is free."""
        folder, name = posixpath.split(path)
        taken = {e["path"] for e in await self.list(folder)} | self.uploading.keys()
        stem, ext = posixpath.splitext(name)
        n = 1
        while (new := posixpath.join(folder, f"{stem} ({n}){ext}")) in taken:
            n += 1
        return clean_path(new)


class Storages(ABC):
    """The storages of all customers."""

    def __init__(self):
        self.opened: dict[str, Storage] = {}

    def of(self, owner: str, limit: int) -> Storage:
        """One object per customer, because it keeps track of running uploads."""
        if owner not in self.opened:
            self.opened[owner] = self._open(owner, limit)
        self.opened[owner].limit = limit
        return self.opened[owner]

    async def close(self) -> None:
        for storage in self.opened.values():
            await storage.close()

    @abstractmethod
    async def add(self, owner: str, limit: int) -> None:
        """Make room for a new customer. Doing it twice is fine."""

    @abstractmethod
    def _open(self, owner: str, limit: int) -> Storage: ...


async def steady(body: AsyncIterator[bytes]) -> AsyncIterator[bytes]:
    """Pass an upload on, but raise TimeoutError if the sender goes quiet."""
    source = aiter(body)
    while (chunk := await asyncio.wait_for(anext(source, None), STALL_SECONDS)) is not None:
        if chunk:
            yield chunk
