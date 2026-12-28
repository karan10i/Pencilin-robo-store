"""The customer's plan, and questions about their files."""
from fastapi import APIRouter

from ...services import ask, plan
from ..deps import Customer
from ..route import ApiRoute
from ..schemas import Question

router = APIRouter(prefix="/api", route_class=ApiRoute)


@router.get("/account")
async def account(customer: Customer):
    return await plan.show(customer)


@router.post("/ask")
async def answer(customer: Customer, data: Question):
    return await ask.answer(customer, data.question)
