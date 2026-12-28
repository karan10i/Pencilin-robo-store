"""Can this server show Word files? The service runs this before each start: python -m app.check"""
import asyncio
import sys
import tempfile
from pathlib import Path

from .core import config
from .previews import convert


async def main() -> None:
    letter = config.BACKEND / "samples/Documents/Sample letter.docx"
    with tempfile.TemporaryDirectory() as work:
        pdf = await convert.document(letter, Path(work))
        print(f"Word files: ok ({pdf.stat().st_size} bytes)", flush=True)


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
