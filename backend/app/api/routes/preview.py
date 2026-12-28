"""Files made ready to show in the browser."""
from fastapi import APIRouter, Request

from ...services import preview
from ..deps import Customer
from ..responses import send
from ..route import PreviewRoute

router = APIRouter(prefix="/api", route_class=PreviewRoute)


@router.get("/view")
async def view(customer: Customer, request: Request, path: str):
    return send(await preview.view(customer, path, request.headers.get("range")))


@router.get("/thumb")
async def thumb(customer: Customer, path: str):
    return send(await preview.thumb(customer, path))


@router.get("/sheet")
async def sheet(customer: Customer, path: str):
    return send(await preview.sheet(customer, path))
