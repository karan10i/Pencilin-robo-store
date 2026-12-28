"""Makes previews and keeps them on disk, so each file is converted only once."""
import asyncio
import hashlib
import json
import shutil
import tempfile
import time
from collections.abc import Awaitable, Callable
from pathlib import Path

from ..core.errors import AppError
from . import convert, sheets
from .kinds import CONVERTED_AUDIO, CONVERTED_IMAGES, DOCUMENTS, SHEETS, extension, view_of

KEEP_SECONDS = 3600      # readable copies don't stay long after a document was opened
THUMB_SIDE = 400
VIEW_SIDE = 4096
NOT_SHOWN = "This kind of file can't be shown here. You can still download it."


class Previews:
    """`source` is a local copy of the file, `name` its name and `key` must change
    whenever the file does. A damaged file can raise any error.

    Make one at a time, to spare a small server: services/preview.py keeps the queue.
    """

    def __init__(self, cache_dir: Path, max_bytes: int):
        self.dir = Path(cache_dir).absolute()
        self.max_bytes = max_bytes
        self.dir.mkdir(parents=True, exist_ok=True)
        for leftover in self.dir.glob("work-*"):        # from a crash
            shutil.rmtree(leftover, ignore_errors=True)

    async def view(self, source: Path, name: str, key: str) -> Path:
        """A version a browser can show: JPEG, MP3 or PDF."""
        ext = extension(name)
        if ext not in DOCUMENTS | CONVERTED_AUDIO | CONVERTED_IMAGES:
            raise AppError(422, NOT_SHOWN)

        async def make(copy: Path, work: Path) -> Path:
            if ext in DOCUMENTS:
                return await convert.document(copy, work)
            if ext in CONVERTED_AUDIO:
                await convert.audio(copy, work / "view.mp3", work)
                return work / "view.mp3"
            await asyncio.to_thread(convert.image, copy, work / "view.jpg", VIEW_SIDE)
            return work / "view.jpg"

        return await self._get(source, name, key, "view", make)

    async def thumb(self, source: Path, name: str, key: str) -> Path:
        """A small JPEG of a picture."""
        if view_of(name) != "image":
            raise AppError(422, NOT_SHOWN)

        async def make(copy: Path, work: Path) -> Path:
            await asyncio.to_thread(convert.image, copy, work / "thumb.jpg", THUMB_SIDE)
            return work / "thumb.jpg"

        return await self._get(source, name, key, "thumb", make)

    async def sheets(self, source: Path, name: str, key: str) -> Path:
        """The cells of a spreadsheet as JSON: [{"name", "rows": [[str]], "cut": bool}]."""
        ext = extension(name)
        if ext not in SHEETS:
            raise AppError(422, NOT_SHOWN)

        async def make(copy: Path, work: Path) -> Path:
            if ext in ("csv", "tsv"):
                delimiter = "\t" if ext == "tsv" else None
                found = [await asyncio.to_thread(sheets.read_csv, copy, Path(name).stem, delimiter)]
            else:
                found = await sheets.workbook(copy, work)
            (work / "sheets.json").write_text(json.dumps(found))
            return work / "sheets.json"

        return await self._get(source, name, key, "sheets", make)

    def cached(self, key: str, what: str) -> Path | None:
        """The file that the method `what` ("view", "thumb" or "sheets") made for `key`,
        or None if that still has to be made."""
        file = next(self.dir.glob(f"{self._prefix(key, what)}.*"), None)
        if file:
            file.touch()      # recently used files are kept longest
        return file

    @staticmethod
    def _prefix(key: str, what: str) -> str:
        return f"{hashlib.sha256(key.encode()).hexdigest()}-{what}"

    async def _get(self, source: Path, name: str, key: str, what: str,
                   make: Callable[[Path, Path], Awaitable[Path]]) -> Path:
        """Return the cached result, or let `make` create it in a temporary folder."""
        if result := self.cached(key, what):
            return result
        with tempfile.TemporaryDirectory(prefix="work-", dir=self.dir, ignore_cleanup_errors=True) as folder:
            work = Path(folder)
            # Never the user's file name: only an extension we know.
            copy = work / f"source.{extension(name)}"
            copy.symlink_to(Path(source).absolute())
            made = await make(copy, work)
            # A rename, so that nobody ever sees half a file.
            kept = made.replace(self.dir / f"{self._prefix(key, what)}{made.suffix}")
        self._make_room(kept)
        return kept

    def _make_room(self, newest: Path) -> None:
        files = sorted((file.stat().st_mtime, file.stat().st_size, file)
                       for file in self.dir.iterdir() if file.is_file() and file != newest)
        total = newest.stat().st_size + sum(size for _, size, _ in files)
        for used, size, file in files:
            if total > self.max_bytes or used < time.time() - KEEP_SECONDS:
                file.unlink(missing_ok=True)
                total -= size
