"""Browse, search, upload, download, move and delete."""
from fastapi import APIRouter, Request

from ...services import files
from ...storage import Conflict
from ..deps import Customer
from ..responses import send
from ..route import ApiRoute
from ..schemas import Move, Paths, Target

router = APIRouter(prefix="/api", route_class=ApiRoute)


@router.get("/usage")
async def usage(customer: Customer):
    return await files.usage(customer)


@router.get("/list")
async def list_folder(customer: Customer, path: str = "/"):
    return await files.list_folder(customer, path)


@router.get("/search")
async def search(customer: Customer, q: str = "", kind: str = ""):
    return await files.search(customer, q, kind)


@router.get("/folders")
async def folders(customer: Customer):
    return await files.folders(customer)


@router.post("/check")
async def check(customer: Customer, data: Paths):
    return await files.taken(customer, data.paths)


@router.post("/folder", status_code=201)
async def make_folder(customer: Customer, data: Target):
    await files.make_folder(customer, data.path)
    return {"ok": True}


@router.post("/move")
async def move(customer: Customer, data: Move):
    await files.move(customer, data.path, data.target)
    return {"ok": True}


@router.delete("/item")
async def delete(customer: Customer, path: str):
    await files.delete(customer, path)
    return {"ok": True}


@router.put("/file", status_code=201)
async def upload(customer: Customer, request: Request, path: str, conflict: Conflict = "fail"):
    size = request.headers.get("content-length", "")
    return await files.upload(customer, path, size, request.stream(), conflict)


@router.get("/file")
async def download(customer: Customer, request: Request, path: str):
    return send(await files.download(customer, path, request.headers.get("range")))


@router.get("/zip")
async def download_zip(customer: Customer, path: str):
    return send(await files.zip(customer, path))
