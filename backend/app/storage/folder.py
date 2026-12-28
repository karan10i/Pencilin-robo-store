"""Mock storage: a plain folder for each customer, filled with sample files the first time."""
import asyncio
import os
import re
import shutil
import tempfile
import zipfile
from collections.abc import AsyncIterator
from datetime import datetime, timezone
from email.utils import formatdate
from pathlib import Path

from ..core.errors import GONE, AppError
from .base import Entry, Opened, Storage, Storages

CHUNK = 256 * 1024


class FolderStorage(Storage):
    def __init__(self, owner: str, root: Path, limit: int, samples: Path | None = None):
        super().__init__(owner, limit)
        self.root = root / "files"
        self.partial = root / "partial"          # uploads that aren't finished
        if not self.root.exists():
            if samples and samples.is_dir():
                shutil.copytree(samples, self.root)
            else:
                self.root.mkdir(parents=True)
        self.partial.mkdir(exist_ok=True)

    async def close(self):
        pass

    def _real(self, path: str) -> Path:
        return self.root / path.lstrip("/")      # clean_path() has already refused ".."

    def _entry(self, real: Path) -> Entry:
        info, is_dir = real.stat(), real.is_dir()
        return {"name": real.name, "path": "/" + real.relative_to(self.root).as_posix(), "dir": is_dir,
                "size": 0 if is_dir else info.st_size,
                "modified": datetime.fromtimestamp(info.st_mtime, timezone.utc).isoformat()}

    # --- reading ------------------------------------------------------------------------

    async def _list(self, path: str) -> list[Entry] | None:
        folder = self._real(path)
        return [self._entry(p) for p in folder.iterdir()] if folder.is_dir() else None

    async def find(self, path: str) -> Entry | None:
        # Asks the disk, because on a Mac "a.txt" and "A.txt" are the same file.
        real = self._real(path)
        return self._entry(real) if path != "/" and real.exists() else None

    async def tree(self) -> dict[str, Entry]:
        return {e["path"]: e for e in map(self._entry, self.root.rglob("*"))}

    async def open(self, path: str, byte_range: str | None = None) -> Opened:
        real = self._real(path)
        if not real.is_file():
            raise AppError(*GONE)
        info = real.stat()
        headers = {"accept-ranges": "bytes", "last-modified": formatdate(info.st_mtime, usegmt=True)}
        start, end, status = 0, info.st_size - 1, 200
        wanted = re.fullmatch(r"bytes=(\d*)-(\d*)", byte_range or "")
        if wanted and any(wanted.groups()):
            first, last = wanted.groups()
            if first:
                start, end = int(first), min(int(last or end), end)
            else:
                start = max(info.st_size - int(last), 0)
            if start > end:
                raise AppError(416, "That part of the file doesn't exist.")
            status = 206
            headers["content-range"] = f"bytes {start}-{end}/{info.st_size}"
        headers["content-length"] = str(end - start + 1)
        return self._opened(status, headers, real.open("rb"), start, end - start + 1)

    async def zip(self, path: str) -> Opened:
        real = self._real(path)
        if not real.exists():
            raise AppError(*GONE)

        def pack():
            out = tempfile.SpooledTemporaryFile(50_000_000)
            base = real if path == "/" else real.parent
            with zipfile.ZipFile(out, "w") as z:
                for p in sorted([real, *real.rglob("*")]):
                    if p != base:
                        z.write(p, p.relative_to(base))
            return out, out.tell()

        out, size = await asyncio.to_thread(pack)
        return self._opened(200, {"content-length": str(size)}, out, 0, size)

    @staticmethod
    def _opened(status: int, headers: dict, file, start: int, length: int) -> Opened:
        async def chunks():
            left = length
            file.seek(start)
            while left > 0 and (data := file.read(min(CHUNK, left))):
                left -= len(data)
                yield data

        async def close():
            file.close()

        return Opened(status, headers, chunks(), close)

    # --- changing -----------------------------------------------------------------------

    async def _mkdir(self, path: str) -> None:
        self._real(path).mkdir()

    async def _delete(self, entry: Entry) -> None:
        real = self._real(entry["path"])
        await asyncio.to_thread(shutil.rmtree if entry["dir"] else os.unlink, real)

    async def _move(self, path: str, target: str) -> None:
        self._real(path).rename(self._real(target))

    async def _write(self, path: str, size: int, body: AsyncIterator[bytes]) -> None:
        handle, name = tempfile.mkstemp(dir=self.partial)
        try:
            with os.fdopen(handle, "wb") as f:
                async for chunk in body:
                    f.write(chunk)
            real = self._real(path)
            real.parent.mkdir(parents=True, exist_ok=True)
            os.replace(name, real)
        finally:
            Path(name).unlink(missing_ok=True)


class FolderStorages(Storages):
    def __init__(self, root: Path, samples: Path):
        super().__init__()
        self.root, self.samples = root, samples

    async def add(self, owner: str, limit: int) -> None:
        pass      # the folder is made when it is first opened

    def _open(self, owner: str, limit: int) -> Storage:
        return FolderStorage(owner, self.root / owner, limit, self.samples)
