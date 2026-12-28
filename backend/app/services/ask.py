"""Questions about the customer's files. MOCK ANSWER until an AI model is connected."""
from ..repositories.accounts import Account
from ..storage import Storages
from .files import files_of
from .items import to_items


class AskService:
    def __init__(self, storages: Storages):
        self.storages = storages

    async def answer(self, customer: Account, question: str) -> dict:
        """The pages need this shape: {"text": str, "sources": [items]}."""
        words = {w.strip("?!.,") for w in question.lower().split()}
        matches = lambda item: sum(len(w) > 3 and w in item["name"].lower() for w in words)
        tree = await files_of(self.storages, customer).tree()
        files = [i for i in to_items(tree.values()) if not i["dir"] and matches(i)]
        return {"text": "This is a sample answer. The files listed have words from your question in their names.",
                "sources": sorted(files, key=matches, reverse=True)[:5]}
