"""Where files are kept. create() picks the kind of storage named by STORAGE_MODE."""
import sys

from ..core import config
from .base import Conflict, Entry, Opened, Storage, Storages, clean_path

__all__ = ["Conflict", "Entry", "Opened", "Storage", "Storages", "clean_path", "create"]


def create() -> Storages:
    if config.STORAGE_MODE == "mock":
        from .folder import FolderStorages
        return FolderStorages(config.DATA_DIR / "mock", samples=config.BACKEND / "samples")
    if config.STORAGE_MODE == "sftpgo":
        from .sftpgo import SftpgoStorages
        return SftpgoStorages(config.SFTPGO_URL)
    sys.exit(f"STORAGE_MODE must be mock or sftpgo, not {config.STORAGE_MODE}")
