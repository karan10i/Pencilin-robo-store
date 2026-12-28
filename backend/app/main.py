"""Puts the app together: the API routes, security headers and the built pages."""
import mimetypes
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse

from . import services
from .api.routes import access, account, admin, files, inbox, preview, sessions
from .core import config
from .core.security import hide_memory
from .core.logs import start_logging

mimetypes.add_type("text/javascript", ".mjs")      # the PDF reader needs these two
mimetypes.add_type("application/wasm", ".wasm")

CSP = ("default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; "
       "img-src 'self' blob: data:; font-src 'self' data: blob:; object-src 'none'; base-uri 'none'; "
       "form-action 'self'; frame-ancestors 'none'")

MAX_BODY = 5_000_000      # enough to check the names of about 50,000 files


@asynccontextmanager
async def lifespan(_: FastAPI):
    hide_memory()
    start_logging(config.LOG_DIR)
    yield
    await services.close()


app = FastAPI(title=config.APP_NAME, lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
for module in (sessions, access, admin, files, preview, account):
    app.include_router(module.router)
if config.TEST_MAIL:
    app.include_router(inbox.router)


@app.middleware("http")
async def guard(request: Request, call_next):
    changes = request.method not in ("GET", "HEAD")
    size = int(request.headers.get("content-length", 0))
    # Other sites can't add this header, so they can't make a signed-in browser change anything.
    if changes and "x-app" not in request.headers:
        response = JSONResponse({"detail": "Missing X-App header."}, 403)
    # Files are read bit by bit. Anything else is read whole, before the login is checked.
    elif request.url.path != "/api/file" and (size > MAX_BODY or "transfer-encoding" in request.headers):
        response = JSONResponse({"detail": "That is too much at once."}, 413)
    else:
        response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "same-origin"
    response.headers["Content-Security-Policy"] = CSP
    response.headers.setdefault("Cache-Control", "private, no-store")
    return response


@app.get("/healthz")
async def healthz():
    return {"ok": True}


@app.get("/{path:path}")
async def pages(path: str):
    """The built files. Any other address opens the app, which shows the right page itself."""
    if path.startswith("api/") or "\0" in path:
        raise HTTPException(404, "There is nothing here.")
    root = config.PAGES_DIR.resolve()
    file = (root / path).resolve() if len(path) < 200 else root      # longer names break the disk's rules
    if file.is_file() and file.is_relative_to(root):
        keep = "public, max-age=31536000, immutable" if path.startswith("assets/") else "no-cache"
        return FileResponse(file, headers={"Cache-Control": keep})
    if not (root / "index.html").is_file():
        raise HTTPException(404, "The pages aren't built yet. Run: npm run build, in frontend/")
    return FileResponse(root / "index.html", headers={"Cache-Control": "no-cache"})
