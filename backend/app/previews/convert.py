"""One converter per file family. Each writes its result into the folder `work`."""
from pathlib import Path

import pillow_heif
from PIL import Image, ImageOps

from ..core.errors import DAMAGED, AppError
from .run import TOO_SLOW, run

pillow_heif.register_heif_opener()

# Named one by one, because Pillow would hand some others (EPS) to outside programs.
IMAGE_FORMATS = ["JPEG", "PNG", "GIF", "WEBP", "AVIF", "BMP", "TIFF", "HEIF"]
Image.MAX_IMAGE_PIXELS = None      # image() has its own limits:
MAX_PIXELS = 50_000_000
MAX_JPEG_PIXELS = 180_000_000      # these shrink while they are read
# Leaves out playlist formats, which can point at other files.
AUDIO_FORMATS = ("asf,amr,amrnb,amrwb,aiff,caf,ac3,eac3,au,matroska,mov,ape,wv,tta,dts,"
                 "mp3,aac,flac,ogg,wav")

# LibreOffice settings: no macros or embedded programs, and nothing loaded from
# other files or the internet (the proxy leads nowhere).
OFFICE_SETTINGS = [
    ("Office.Common/Security/Scripting", "DisableMacrosExecution", "true"),
    ("Office.Common/Security/Scripting", "MacroSecurityLevel", "3"),
    # This also leaves charts out of documents and slides. Without this line they
    # show, and LibreOffice opens embedded objects from files we don't trust.
    ("Office.Common/Security/Scripting", "DisableActiveContent", "true"),
    ("Office.Common/Security/Scripting", "BlockUntrustedRefererLinks", "true"),
    ("Office.Writer/Content/Update", "Link", "0"),      # never
    ("Office.Calc/Content/Update", "Link", "2"),        # never
    ("Inet/Settings", "ooInetProxyType", "2"),
    ("Inet/Settings", "ooInetHTTPProxyName", "127.0.0.1"),
    ("Inet/Settings", "ooInetHTTPProxyPort", "9"),
    ("Inet/Settings", "ooInetHTTPSProxyName", "127.0.0.1"),
    ("Inet/Settings", "ooInetHTTPSProxyPort", "9"),
]


def image(source: Path, out: Path, longest_side: int) -> None:
    """Save any picture as a JPEG that is upright and at most `longest_side` wide or high."""
    with Image.open(source, formats=IMAGE_FORMATS) as picture:
        limit = MAX_JPEG_PIXELS if picture.format == "JPEG" else MAX_PIXELS
        if picture.width * picture.height > limit:
            raise AppError(422, TOO_SLOW)
        colours = picture.info.get("icc_profile") if picture.mode in ("RGB", "RGBA") else None
        if picture.mode in ("1", "P", "PA"):          # few colours; these shrink badly
            picture = picture.convert("RGBA")
        picture.thumbnail((longest_side, longest_side))
        picture = ImageOps.exif_transpose(picture)
        if picture.mode.startswith("I;16"):         # 16-bit greys, from scanners
            picture = picture.point(lambda grey: grey / 256).convert("L")
        if picture.has_transparency_data:
            picture = picture.convert("RGBA")
            paper = Image.new("RGBA", picture.size, "white")
            picture = Image.alpha_composite(paper, picture)
        picture.convert("RGB").save(out, "JPEG", quality=85, icc_profile=colours)


async def audio(source: Path, out: Path, work: Path) -> None:
    """Save the first sound track as an MP3."""
    await run("ffmpeg", "-nostdin", "-v", "error",
              "-protocol_whitelist", "file", "-format_whitelist", AUDIO_FORMATS,
              "-i", str(source), "-map", "0:a:0", "-map_metadata", "-1",
              "-ac", "2", "-ar", "44100", "-b:a", "160k", str(out), cwd=work)


async def office(source: Path, target: str, work: Path) -> Path:
    """Let LibreOffice turn `source` into `target` ("pdf", ...). Returns the folder written to."""
    settings = "".join(
        f'<item oor:path="/org.openoffice.{path}"><prop oor:name="{name}" oor:op="fuse">'
        f"<value>{value}</value></prop></item>" for path, name, value in OFFICE_SETTINGS)
    profile = work / "profile"
    (profile / "user").mkdir(parents=True, exist_ok=True)
    (profile / "user/registrymodifications.xcu").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>'
        '<oor:items xmlns:oor="http://openoffice.org/2001/registry">'
        f"{settings}</oor:items>")
    out = work / ("out-" + target[:3])
    await run("soffice", f"-env:UserInstallation={profile.as_uri()}", "--headless",
              "--norestore", "--convert-to", target, "--outdir", str(out), str(source), cwd=work)
    if not out.is_dir() or not any(out.iterdir()):      # it reports success even when it fails
        raise AppError(*DAMAGED)
    return out


async def document(source: Path, work: Path) -> Path:
    """Text documents and slides become a PDF."""
    out = await office(source, "pdf", work)
    return next(out.iterdir())
