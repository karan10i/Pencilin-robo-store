"""Shows files in the browser. Types it can't open itself are converted first."""
import asyncio
import tempfile
import time
from collections import Counter
from pathlib import Path

from ..core.errors import GONE, AppError
from ..previews import Previews, content_type, needs_conversion, view_of
from ..repositories.accounts import Account
from ..storage import Entry, Storage, Storages, clean_path
from .files import Sending, files_of

WAITING_EACH = 3         # conversions one customer may have waiting
FAILED_SECONDS = 300     # don't try a file again for this long


class PreviewService:
    """Returns the open file, or the path of a converted copy."""

    def __init__(self, storages: Storages, previews: Previews):
        self.storages, self.previews = storages, previews
        self.one_at_a_time = asyncio.Lock()
        self.waiting: Counter[str] = Counter()      # by customer
        self.failed: dict[str, float] = {}          # when, by the key of the file

    async def view(self, customer: Account, path: str, byte_range: str | None) -> Sending | Path:
        path, storage = clean_path(path), files_of(self.storages, customer)
        if view_of(path) in (None, "sheet"):
            raise AppError(415, "This type of file can only be downloaded.")
        if needs_conversion(path):
            return await self._converted(storage, path, "view")
        return Sending(await storage.open(path, byte_range), content_type(path))

    async def thumb(self, customer: Account, path: str) -> Path:
        path = clean_path(path)
        if view_of(path) != "image":
            raise AppError(415, "Only photos have a small version.")
        return await self._converted(files_of(self.storages, customer), path, "thumb")

    async def sheet(self, customer: Account, path: str) -> Path:
        path = clean_path(path)
        if view_of(path) != "sheet":
            raise AppError(415, "This file isn't a spreadsheet.")
        return await self._converted(files_of(self.storages, customer), path, "sheets")

    async def _converted(self, storage: Storage, path: str, what: str) -> Path:
        """The file made by previews.view, .thumb or .sheets for a stored file."""
        entry = await storage.find(path)
        if not entry or entry["dir"]:
            raise AppError(*GONE)
        key = f"{storage.owner}|{path}|{entry['modified']}|{entry['size']}"
        if ready := self.previews.cached(key, what):
            return ready
        if self.waiting[storage.owner] >= WAITING_EACH:
            raise AppError(429, "Your other documents are still being prepared. Try again in a moment.")
        self.waiting[storage.owner] += 1
        try:
            async with self.one_at_a_time:
                # Someone else may have made it while we waited.
                return self.previews.cached(key, what) or await self._convert(storage, entry, what, key)
        finally:
            self.waiting[storage.owner] -= 1

    async def _convert(self, storage: Storage, entry: Entry, what: str, key: str) -> Path:
        self.failed = {k: at for k, at in self.failed.items() if at > time.time() - FAILED_SECONDS}
        if key in self.failed:
            raise AppError(422, "This file couldn't be shown a moment ago. You can download it, or try again later.")
        self.failed[key] = time.time()      # until it has worked
        with tempfile.NamedTemporaryFile() as copy:
            opened = await storage.open(entry["path"])
            try:
                async for chunk in opened.chunks:
                    copy.write(chunk)
            finally:
                await opened.close()
            copy.flush()
            made = await getattr(self.previews, what)(Path(copy.name), entry["name"], key)
        del self.failed[key]
        return made
