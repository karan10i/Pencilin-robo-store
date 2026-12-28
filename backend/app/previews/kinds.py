"""What each file extension is, and how it is shown."""

# Browsers show these as they are.
NATIVE_TYPES = {
    "jpg": "image/jpeg", "jpeg": "image/jpeg", "jfif": "image/jpeg", "png": "image/png",
    "gif": "image/gif", "webp": "image/webp", "avif": "image/avif", "bmp": "image/bmp",
    "mp3": "audio/mpeg", "m4a": "audio/mp4", "wav": "audio/wav", "ogg": "audio/ogg",
    "oga": "audio/ogg", "opus": "audio/ogg", "flac": "audio/flac", "aac": "audio/aac",
    "weba": "audio/webm",
    "mp4": "video/mp4", "m4v": "video/mp4", "mov": "video/quicktime", "webm": "video/webm",
    "pdf": "application/pdf",
}

# Always sent as plain text. That matters for html and svg, which could run
# scripts with the owner's login if the browser opened them as pages.
PLAIN_TEXT = "text/plain; charset=utf-8"
MARKDOWN = set("md markdown".split())
TEXT = set("""
    txt text log json jsonl ndjson xml yaml yml toml ini cfg conf env properties
    py pyi ipynb js mjs cjs jsx ts tsx vue svelte css scss sass less html htm xhtml svg
    sh bash zsh fish bat cmd ps1 sql c h cc cpp cxx hpp cs java kt kts go rs rb php pl
    pm lua r swift scala dart ex exs erl hs clj groovy gradle make mk cmake dockerfile
    tf proto graphql diff patch tex bib rst adoc org srt vtt ics vcf gitignore
    editorconfig
""".split())

# These are converted first, one converter each (see convert.py and sheets.py).
CONVERTED_IMAGES = set("heic heif tif tiff".split())
CONVERTED_AUDIO = set("""
    wma amr awb aiff aif aifc caf ac3 eac3 au snd mka 3ga ape wv tta mp2 dts
""".split())
DOCUMENTS = set("""
    doc docx docm dot dotx dotm odt ott rtf
    ppt pptx pptm pps ppsx ppsm pot potx potm odp otp
""".split())
SHEETS = set("xls xlsx xlsm xlsb xlt xltx xltm ods ots csv tsv".split())


def extension(name: str) -> str:
    """"Photo.JPG" -> "jpg". "Makefile" -> "" and ".gitignore" -> "gitignore"."""
    return name.rpartition("/")[2].rpartition(".")[2].lower() if "." in name else ""


def view_of(name: str) -> str | None:
    """The viewer a file opens in, or None when it can only be downloaded."""
    ext = extension(name)
    if ext in NATIVE_TYPES:
        kind = NATIVE_TYPES[ext].partition("/")[0]
        return "pdf" if kind == "application" else kind
    for kind, extensions in (("text", TEXT), ("markdown", MARKDOWN), ("sheet", SHEETS),
                             ("image", CONVERTED_IMAGES), ("audio", CONVERTED_AUDIO),
                             ("pdf", DOCUMENTS)):
        if ext in extensions:
            return kind
    return None


def needs_conversion(name: str) -> bool:
    return extension(name) in CONVERTED_IMAGES | CONVERTED_AUDIO | DOCUMENTS | SHEETS


def content_type(name: str) -> str:
    """The type to send an original file with. Unknown files are only downloads."""
    ext = extension(name)
    if ext in TEXT | MARKDOWN:
        return PLAIN_TEXT
    return NATIVE_TYPES.get(ext, "application/octet-stream")
