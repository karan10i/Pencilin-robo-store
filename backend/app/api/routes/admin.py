"""The admin page."""
from fastapi import APIRouter, Depends, Request

from ...services import leads
from ..deps import require_admin
from ..route import ApiRoute

router = APIRouter(prefix="/api/admin", route_class=ApiRoute, dependencies=[Depends(require_admin)])


@router.get("/overview")
async def overview():
    return await leads.overview()


@router.post("/leads/{id}/approve")
async def approve(id: str, request: Request):
    return noted(request, await leads.approve(id))


@router.post("/leads/{id}/waitlist")
async def waitlist(id: str, request: Request):
    return noted(request, await leads.waitlist(id))


@router.post("/leads/{id}/decline")
async def decline(id: str):
    return await leads.decline(id)


@router.post("/leads/{id}/resend")
async def resend(id: str, request: Request):
    return noted(request, await leads.resend(id))


def noted(request: Request, decision: dict) -> dict:
    """A mail that failed also goes to the log."""
    request.state.note = decision["mail_error"]
    return decision
