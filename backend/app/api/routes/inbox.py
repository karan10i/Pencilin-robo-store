"""The mails that were not really sent. main.py adds this only while config.TEST_MAIL is on."""
from fastapi import APIRouter

from ...services import mailer
from ..route import ApiRoute

router = APIRouter(prefix="/api", route_class=ApiRoute)


@router.get("/test-mails")
async def test_mails():
    return list(mailer.mails)
