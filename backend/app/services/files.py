"""Browse, search, upload, download, move and delete a customer's files."""
import mimetypes
import posixpath
from collections.abc import AsyncIterator
from dataclasses import dataclass

from ..core import config
from ..core.errors import GONE, AppError
from ..repositories.accounts import Account
from ..storage import Conflict, Opened, Storage, Storages, clean_path
from .items import search, to_items

SEARCH_LIMIT = 500


@dataclass
class Sending:
    """An open file on its way to the browser."""
    opened: Opened
    content_type: str
    download_as: str = ""      # empty: show it, don't save it


def extension(path: str) -> str:
    return posixpath.splitext(path)[1].lower()


def files_of(storages: Storages, customer: Account) -> Storage:
    return storages.of(customer.id, int(customer.plan_gb * config.GB))


class FileService:
    def __init__(self, storages: Storages):
        self.storages = storages

    async def usage(self, customer: Account) -> dict:
        storage = files_of(self.storages, customer)
        return {"used": await storage.used(), "limit": storage.limit}

    async def list_folder(self, customer: Account, path: str) -> dict:
        path = clean_path(path)
        return {"path": path, "items": to_items(await files_of(self.storages, customer).list(path))}

    async def search(self, customer: Account, words: str, kind: str) -> dict:
        found = search((await files_of(self.storages, customer).tree()).values(), words, kind)
        return {"items": found[:SEARCH_LIMIT], "total": len(found)}

    async def folders(self, customer: Account) -> list[str]:
        tree = await files_of(self.storages, customer).tree()
        return ["/"] + sorted((path for path, entry in tree.items() if entry["dir"]), key=str.lower)

    async def taken(self, customer: Account, paths: list[str]) -> list[str]:
        """Which of these paths already exist."""
        tree = await files_of(self.storages, customer).tree()
        return [path for path in paths if path in tree]

    async def make_folder(self, customer: Account, path: str) -> None:
        await files_of(self.storages, customer).mkdir(clean_path(path))

    async def move(self, customer: Account, path: str, target: str) -> None:
        path, target = clean_path(path), clean_path(target)
        if extension(path) in config.ALLOWED_TYPES and extension(target) not in config.ALLOWED_TYPES:
            raise AppError(415, f"Keep {extension(path)} at the end of the name.")
        await files_of(self.storages, customer).move(path, target)

    async def delete(self, customer: Account, path: str) -> None:
        await files_of(self.storages, customer).delete(clean_path(path))

    async def upload(self, customer: Account, path: str, size: str, body: AsyncIterator[bytes],
                     conflict: Conflict) -> dict:
        """`size` is the Content-Length header."""
        if not size.isdigit():
            raise AppError(411, "The size of the file is missing.")
        path = clean_path(path)
        if extension(path) not in config.ALLOWED_TYPES:
            raise AppError(415, "Only these files can be added for now: " + ", ".join(config.ALLOWED_TYPES))
        if int(size) > config.MAX_UPLOAD_MB * 1_000_000:
            raise AppError(413, f"One file can be at most {config.MAX_UPLOAD_MB} MB.")
        return {"path": await files_of(self.storages, customer).upload(path, int(size), body, conflict)}

    async def download(self, customer: Account, path: str, byte_range: str | None) -> Sending:
        path = clean_path(path)
        name = posixpath.basename(path)
        return Sending(await files_of(self.storages, customer).open(path, byte_range),
                       mimetypes.guess_type(name)[0] or "application/octet-stream", name)

    async def zip(self, customer: Account, path: str) -> Sending:
        path, storage = clean_path(path), files_of(self.storages, customer)
        if path != "/" and not await storage.find(path):
            raise AppError(*GONE)
        name = posixpath.basename(path) or config.APP_NAME
        return Sending(await storage.zip(path), "application/zip", name + ".zip")
