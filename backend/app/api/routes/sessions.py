"""Signing in and out."""
from fastapi import APIRouter, Response

from ...services import sessions
from ..deps import COOKIE, Address, SessionToken
from ..responses import set_session
from ..route import ApiRoute
from ..schemas import Login

router = APIRouter(prefix="/api", route_class=ApiRoute)


@router.post("/login")
async def login(data: Login, address: Address, response: Response):
    token, role = await sessions.login(data.email, data.password, address)
    set_session(response, token)
    return {"role": role}


@router.post("/logout")
async def logout(token: SessionToken, response: Response):
    await sessions.logout(token)
    response.delete_cookie(COOKIE)
    return {"ok": True}


@router.get("/me")
async def me(token: SessionToken):
    return await sessions.me(token)


@router.post("/still-here")
async def still_here(token: SessionToken):
    """The person is active, for example scrolling through a long document."""
    await sessions.anyone(token)
    return {"ok": True}
