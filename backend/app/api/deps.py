"""What the routes ask for: who is signed in, and where the call comes from."""
from ipaddress import ip_network
from typing import Annotated

from fastapi import Depends, Request

from ..repositories.accounts import Account
from ..services import sessions

COOKIE = "session"


async def session_token(request: Request) -> str:
    return request.cookies.get(COOKIE, "")


async def address(request: Request) -> str:
    """Behind nginx this is the visitor's address, because uvicorn believes FORWARDED_ALLOW_IPS."""
    host = request.client.host if request.client else "?"
    # One home has a whole block of IPv6 addresses.
    return str(ip_network(host + "/64", strict=False)) if ":" in host else host


def is_active(request: Request) -> bool:
    """Pages mark the requests they make by themselves. Those don't keep a session alive."""
    return "x-background" not in request.headers


async def require_customer(request: Request, token: "SessionToken") -> Account:
    account = await sessions.customer(token, is_active(request))
    request.state.who = account.id
    return account


async def require_admin(request: Request, token: "SessionToken") -> None:
    await sessions.admin(token, is_active(request))
    request.state.who = "admin"


SessionToken = Annotated[str, Depends(session_token)]
Address = Annotated[str, Depends(address)]
Customer = Annotated[Account, Depends(require_customer)]
