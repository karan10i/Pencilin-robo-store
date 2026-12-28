"""Every API call passes through here: the one place that catches errors and writes the log.

A call goes: routes/*.py -> one service -> repositories, storage, previews or mail.
Those just raise. ApiRoute turns what they raise into an answer the pages can show."""
import errno
import time

import httpx
from fastapi import HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.routing import APIRoute
from starlette.requests import ClientDisconnect

from ..core.errors import DAMAGED, GONE, TAKEN, AppError
from ..core.logs import log

BUG = (500, "Something went wrong on our side. Try again in a moment.")


class ApiRoute(APIRoute):
    unknown = BUG      # the answer to an error that explain() doesn't know

    def get_route_handler(self):
        call = super().get_route_handler()

        async def handler(request: Request) -> Response:
            started = time.perf_counter()
            try:
                response = await call(request)
            except Exception as error:
                status, message = explain(error) or self.unknown
                write_log(request, status, time.perf_counter() - started, error)
                return JSONResponse({"detail": message}, status)
            write_log(request, response.status_code, time.perf_counter() - started)
            return response

        return handler


class PreviewRoute(ApiRoute):
    """Damaged files make the converters raise nearly anything."""
    unknown = DAMAGED


def explain(e: Exception) -> tuple[int, str] | None:
    """The status and message for an error, or None if it is not one we expect."""
    if isinstance(e, AppError):
        return e.status, e.message
    if isinstance(e, HTTPException):
        return e.status_code, e.detail
    if isinstance(e, RequestValidationError):
        fields = ", ".join(sorted({str(error["loc"][-1]).replace("_", " ") for error in e.errors()}))
        return 422, f"Please check: {fields}."
    if isinstance(e, httpx.HTTPError):
        return 502, "The storage isn't answering. Reload the page in a moment to see what was saved."
    if isinstance(e, (FileNotFoundError, NotADirectoryError)):
        return GONE
    if isinstance(e, FileExistsError):
        return TAKEN
    if isinstance(e, ClientDisconnect):
        return 400, "The upload was cut off."
    if isinstance(e, TimeoutError):
        return 408, "That took too long. Try again."
    if isinstance(e, OSError) and e.errno == errno.ENOSPC:
        return 507, "The server has no working space left. Try again in a few minutes."
    return None


def write_log(request: Request, status: int, seconds: float, error: Exception | None = None) -> None:
    """Never the query, the body or the cookie: they hold file names, emails and passwords."""
    state = request.state
    address = request.client.host if request.client else "?"
    line = (f"{request.method} {request.scope['route'].path} {status} {seconds * 1000:.0f}ms "
            f"who={getattr(state, 'who', '-')} ip={address}")
    if isinstance(error, AppError):
        note = error.reason
    else:
        note = type(error).__name__ if error else getattr(state, "note", "")
    line += f" ({note})" if note else ""
    if error and explain(error) is None:
        log.error(line, exc_info=error)
    elif status >= 500 or note:
        log.warning(line)
    else:
        log.info(line)
