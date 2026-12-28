import time

from .errors import AppError


class Limiter:
    """Refuses an address or email that tries too often. Kept in memory."""

    def __init__(self, times: int, seconds: float):
        self.times, self.seconds = times, seconds
        self.seen: dict[str, list[float]] = {}

    def check(self, key: str) -> None:
        now = time.time()
        for k in list(self.seen):
            self.seen[k] = [t for t in self.seen[k] if t > now - self.seconds]
            if not self.seen[k]:
                del self.seen[k]
        if len(self.seen.get(key, [])) >= self.times:
            raise AppError(429, f"Too many tries. Wait {self.seconds / 60:.0f} minutes and try again.")

    def add(self, key: str) -> None:
        """Count a try, or refuse it."""
        self.check(key)
        self.seen.setdefault(key, []).append(time.time())

    def take_back(self, key: str) -> None:
        """Forget the last try."""
        if self.seen.get(key):
            self.seen[key].pop()
