"""Answers that aren't plain JSON: files and the session cookie."""
from collections.abc import AsyncIterator
from pathlib import Path
from urllib.parse import quote

from fastapi import Response
from fastapi.responses import FileResponse, StreamingResponse
from starlette.background import BackgroundTask

from ..core import config
from ..core.logs import log
from ..services.files import Sending
from .deps import COOKIE


def send(file: Sending | Path) -> Response:
    if isinstance(file, Path):
        return FileResponse(file)
    headers = {**file.opened.headers, "content-type": file.content_type}
    if file.download_as:
        headers["content-disposition"] = f"attachment; filename*=UTF-8''{quote(file.download_as, safe='')}"
    return StreamingResponse(logged(file.opened.chunks), file.opened.status, headers,
                             background=BackgroundTask(file.opened.close))


async def logged(chunks: AsyncIterator[bytes]) -> AsyncIterator[bytes]:
    """By now the answer has begun, so ApiRoute can't see an error any more. The browser sees a file that is cut off."""
    try:
        async for chunk in chunks:
            yield chunk
    except Exception:
        log.exception("A download broke off")
        raise


def set_session(response: Response, token: str) -> None:
    """Without an end date, so the browser forgets it when it closes. The server ends it earlier."""
    response.set_cookie(COOKIE, token, httponly=True, secure=config.COOKIE_SECURE, samesite="lax")
