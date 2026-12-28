"""Asking for access: sign up, confirm the email, choose a password."""
from fastapi import APIRouter, Request, Response

from ...services import access
from ..deps import Address
from ..responses import set_session
from ..route import ApiRoute
from ..schemas import Forgot, NewPassword, SignUp, Token

router = APIRouter(prefix="/api", route_class=ApiRoute)


@router.post("/signup", status_code=202)
async def sign_up(data: SignUp, address: Address):
    await access.sign_up(data.name, data.email, data.use_case, address)
    return {"ok": True}


@router.post("/confirm")
async def confirm(data: Token, request: Request):
    email, request.state.note = await access.confirm(data.token)
    return {"email": email}


@router.post("/forgot", status_code=202)
async def forgot(data: Forgot, address: Address, request: Request):
    # A mail error goes only to the log: showing it would tell who has an account.
    request.state.note = await access.forgot(data.email, address)
    return {"ok": True}


@router.post("/password")
async def choose_password(data: NewPassword, response: Response):
    set_session(response, await access.choose_password(data.token, data.password))
    return {"role": "customer"}
