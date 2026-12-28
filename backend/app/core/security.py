"""Password hashes, and the keys made from ENCRYPTION_KEY."""
import base64
import ctypes
import hashlib
import hmac
import os
import sys

from . import config

def hide_memory() -> None:
    """LibreOffice runs as the same user as the app. This keeps it from reading the app's memory and settings,
    should a document ever take it over."""
    if sys.platform == "linux":
        ctypes.CDLL(None).prctl(4, 0)      # PR_SET_DUMPABLE


SCRYPT = {"n": 2**15, "r": 8, "p": 1, "maxmem": 64 * 1024 * 1024}


def hash_password(password: str) -> str:
    salt = os.urandom(16)
    return salt.hex() + "$" + hashlib.scrypt(password.encode(), salt=salt, **SCRYPT).hex()


NOBODY = hash_password(os.urandom(16).hex())


def password_matches(password: str, hashed: str) -> bool:
    """Takes as long for an unknown account (hashed is "") as for a known one."""
    salt, _, expected = (hashed or NOBODY).partition("$")
    found = hashlib.scrypt(password.encode("utf-8", "replace"), salt=bytes.fromhex(salt), **SCRYPT)
    return hmac.compare_digest(found.hex(), expected)


def key_for(purpose: str) -> str:
    """A separate key for each purpose, always the same for the same ENCRYPTION_KEY."""
    made = hmac.digest(config.ENCRYPTION_KEY.encode(), purpose.encode(), "sha256")
    return base64.urlsafe_b64encode(made).decode()
