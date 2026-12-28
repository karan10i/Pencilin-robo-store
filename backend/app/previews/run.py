"""Runs LibreOffice and ffmpeg on files we don't trust."""
import asyncio
import contextlib
import os
import shutil
import signal
from pathlib import Path

from ..core.errors import DAMAGED, AppError

TIMEOUT = 90                # seconds
MEMORY = 1_500_000_000      # a small file can make LibreOffice use everything it gets
OUTPUT = 300_000_000        # largest file a converter may write

MISSING = "The server can't show this kind of file, because LibreOffice or ffmpeg isn't installed."
TOO_SLOW = "This file is too large to show here. You can still download it."


async def run(*command: str, cwd: Path) -> None:
    """Run a converter inside `cwd`, with limits, and wait for it."""
    if not shutil.which(command[0]):
        raise AppError(422, MISSING)
    limits = ["prlimit", f"--as={MEMORY}", f"--cpu={TIMEOUT}", f"--fsize={OUTPUT}", "--core=0"]
    if not shutil.which("prlimit"):     # only Linux has it
        limits = []
    # A short environment of our own: ours holds the passwords from .env. See also hide_memory().
    env = {"PATH": os.environ["PATH"], "LANG": "C.UTF-8",
           "HOME": str(cwd), "TMPDIR": str(cwd)}
    process = await asyncio.create_subprocess_exec(
        *limits, *command, cwd=cwd, env=env, start_new_session=True,
        stdin=asyncio.subprocess.DEVNULL, stdout=asyncio.subprocess.DEVNULL,
        stderr=asyncio.subprocess.DEVNULL)
    waiting = asyncio.create_task(process.wait())
    try:
        finished, _ = await asyncio.wait([waiting], timeout=TIMEOUT)
    finally:
        # Leave nothing running, whatever happened.
        with contextlib.suppress(ProcessLookupError):      # nothing was left
            os.killpg(process.pid, signal.SIGKILL)
        status = await waiting
    if not finished or status in (-signal.SIGKILL, -signal.SIGXCPU, -signal.SIGXFSZ):     # over a limit
        raise AppError(422, TOO_SLOW)
    if status:
        raise AppError(*DAMAGED)
