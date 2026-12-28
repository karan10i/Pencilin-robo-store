"""The log files. Today is in log.txt, earlier days in files such as 2026-12-27_log.txt."""
import logging
from datetime import date, timedelta
from pathlib import Path

KEEP_DAYS = 7
MAX_BYTES = 20_000_000      # a day. A flood of requests must not fill the disk.


class DailyFile(logging.FileHandler):
    def __init__(self, folder: Path):
        folder.mkdir(parents=True, exist_ok=True)
        self.folder, self.today = folder, folder / "log.txt"
        # The app may have been off for some days: the file belongs to the day it was last written.
        self.day = date.fromtimestamp(self.today.stat().st_mtime) if self.today.exists() else date.today()
        super().__init__(self.today, encoding="utf-8")
        self.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(message)s", "%Y-%m-%d %H:%M:%S"))

    def emit(self, record: logging.LogRecord) -> None:
        if not self.today.exists():      # someone deleted or moved it
            self.close()
            self.stream = self._open()
        if self.day != date.today():
            self._start_new_day()
        if self.today.stat().st_size < MAX_BYTES:
            super().emit(record)

    def _start_new_day(self) -> None:
        self.close()
        self.today.rename(self.folder / f"{self.day}_log.txt")
        self.day = date.today()
        oldest = f"{self.day - timedelta(days=KEEP_DAYS)}_log.txt"
        for file in self.folder.glob("????-??-??_log.txt"):
            if file.name < oldest:
                file.unlink()
        self.stream = self._open()


log = logging.getLogger("app")


def start_logging(folder: Path) -> None:
    log.setLevel(logging.INFO)
    log.propagate = False
    log.addHandler(DailyFile(folder))
