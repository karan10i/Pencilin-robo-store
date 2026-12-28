"""The data the pages send. FastAPI checks it before a route runs."""
import re
from typing import Annotated

from pydantic import AfterValidator, BaseModel, Field

EMAIL = re.compile(r"[^\s@<>,;:\"()\[\]\\]+@[^\s@<>,;:\"()\[\]\\]+\.[^\s@<>,;:\"()\[\]\\]+")


def clean_email(value: str) -> str:
    value = value.strip().lower()
    if not EMAIL.fullmatch(value) or not value.isprintable():
        raise ValueError("not an email address")
    return value


def one_line(value: str) -> str:
    value = " ".join(value.split())
    if not value or not value.isprintable():
        raise ValueError("needs a name")
    return value


def not_empty(value: str) -> str:
    if not value.strip():
        raise ValueError("needs some text")
    return value.strip()


Email = Annotated[str, Field(max_length=254), AfterValidator(clean_email)]


class Login(BaseModel):
    email: str = Field(max_length=254)
    password: str = Field(max_length=200)


class SignUp(BaseModel):
    name: Annotated[str, Field(max_length=80), AfterValidator(one_line)]
    email: Email
    use_case: Annotated[str, Field(max_length=1000), AfterValidator(not_empty)]


class Forgot(BaseModel):
    email: Email


class Token(BaseModel):
    token: str = Field(max_length=100)


class NewPassword(Token):
    password: str = Field(min_length=10, max_length=200)


class Paths(BaseModel):
    paths: list[str]


class Target(BaseModel):
    path: str


class Move(Target):
    target: str


class Question(BaseModel):
    question: str = Field(min_length=1, max_length=2000)
