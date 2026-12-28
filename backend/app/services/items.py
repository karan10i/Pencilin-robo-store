"""Turns storage entries into the items the pages show."""
import posixpath

from ..previews import view_of

VIEW_KINDS = {"image": "photo", "audio": "audio", "video": "video", "pdf": "document",
              "sheet": "document", "markdown": "note"}
# Kinds that can't be told from the way a file is shown.
EXTENSION_KINDS = {".svg": "photo", ".txt": "note", ".mkv": "video", ".avi": "video", ".wmv": "video",
                   ".epub": "document"}


def kind_of(entry: dict) -> str:
    if entry["dir"]:
        return "folder"
    ext = posixpath.splitext(entry["name"])[1].lower()
    return EXTENSION_KINDS.get(ext) or VIEW_KINDS.get(view_of(entry["name"]) or "", "other")


def to_items(entries) -> list[dict]:
    """Folders first, then by name."""
    items = [{**e, "kind": kind_of(e), "view": None if e["dir"] else view_of(e["name"])} for e in entries]
    return sorted(items, key=lambda e: (not e["dir"], e["name"].lower()))


def search(entries, words: str = "", kind: str = "") -> list[dict]:
    """Items whose path has every word, of one kind if given. Newest first."""
    wanted = words.lower().split()
    found = [e for e in to_items(entries)
             if (not kind or e["kind"] == kind) and all(w in e["path"].lower() for w in wanted)]
    return sorted(found, key=lambda e: e["modified"], reverse=True)
