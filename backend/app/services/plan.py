"""The customer's own plan. There are no payments yet, so prices and renewal are empty."""
from ..repositories.accounts import Account

PLAN_SIZES = [4, 8, 20, 50, 75, 100]


class PlanService:
    async def show(self, customer: Account) -> dict:
        return {"status": "active", "renews_on": None, "plan_gb": customer.plan_gb,
                "plans": [{"gb": gb, "price_inr": None} for gb in PLAN_SIZES]}
