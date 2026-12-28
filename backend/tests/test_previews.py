"""Builds its own sample files and converts them for real."""
import asyncio
import json
import os
import re
import subprocess
import time
import zipfile

import docx
import openpyxl
import pptx
import pytest
from PIL import Image

from app.core.errors import AppError
from app.previews import Previews, content_type, needs_conversion, view_of
from app.previews import convert, run

RED = (200, 30, 30)


@pytest.fixture
def previews(tmp_path):
    return Previews(tmp_path / "cache", 500_000_000)


def go(work):
    return asyncio.run(work)


def cells(work):
    return json.loads(go(work).read_text())


def pdf_text(file):
    return subprocess.run(["pdftotext", file, "-"], capture_output=True, text=True).stdout


def sound(file, *options):
    subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "sine=duration=1",
                    *options, file], check=True)
    return file


def is_red(picture, at):
    r, g, b = picture.convert("RGB").getpixel(at)
    return r > 150 and g < 90 and b < 90


# --- kinds ---

@pytest.mark.parametrize("name,view,converts,sent_as", [
    ("Photo.JPG", "image", False, "image/jpeg"),
    ("a.heic", "image", True, "application/octet-stream"),
    ("a.mp3", "audio", False, "audio/mpeg"),
    ("a.wma", "audio", True, "application/octet-stream"),
    ("a.mov", "video", False, "video/quicktime"),
    ("a.mkv", None, False, "application/octet-stream"),
    ("a.pdf", "pdf", False, "application/pdf"),
    ("a.DOCX", "pdf", True, "application/octet-stream"),
    ("a.xls", "sheet", True, "application/octet-stream"),
    ("a.csv", "sheet", True, "application/octet-stream"),
    ("a.md", "markdown", False, "text/plain; charset=utf-8"),
    ("a.svg", "text", False, "text/plain; charset=utf-8"),
    ("a.html", "text", False, "text/plain; charset=utf-8"),
    ("folder.txt/noextension", None, False, "application/octet-stream"),
    ("a.zip", None, False, "application/octet-stream"),
])
def test_kinds(name, view, converts, sent_as):
    assert (view_of(name), needs_conversion(name), content_type(name)) == (view, converts, sent_as)


# --- pictures ---

def test_heic_becomes_jpeg(previews, tmp_path):
    Image.new("RGB", (640, 480), RED).save(tmp_path / "x", "HEIF")
    file = go(previews.view(tmp_path / "x", "IMG_1.HEIC", "k"))
    with Image.open(file) as made:
        assert (file.suffix, made.format, made.size) == (".jpg", "JPEG", (640, 480))
        assert is_red(made, (10, 10))


def test_thumb_is_small_and_upright(previews, tmp_path):
    picture = Image.new("RGB", (1000, 500), "white")
    picture.paste(RED, (0, 0, 500, 500))            # left half red
    exif = Image.Exif()
    exif[0x0112] = 6                                # "turn me a quarter to the right"
    picture.save(tmp_path / "x", "JPEG", exif=exif)
    with Image.open(go(previews.thumb(tmp_path / "x", "a.jpg", "k"))) as made:
        assert made.size == (200, 400)
        assert is_red(made, (100, 50)) and not is_red(made, (100, 350))


@pytest.mark.parametrize("mode,colour,format,name", [
    ("RGBA", (0, 0, 0, 0), "PNG", "a.png"), ("P", 0, "GIF", "a.gif"),
    ("CMYK", (0, 0, 0, 0), "TIFF", "a.tif"), ("I;16", 65535, "TIFF", "a.tiff"),
    ("1", 1, "BMP", "a.bmp"), ("RGB", "white", "WEBP", "a.webp"),
    ("RGB", "white", "AVIF", "a.avif"),
])
def test_thumb_of_every_format(previews, tmp_path, mode, colour, format, name):
    picture = Image.new(mode, (900, 600), colour)
    if mode == "P":
        picture.putpalette([255, 255, 255] * 256)
    picture.save(tmp_path / "x", format)
    with Image.open(go(previews.thumb(tmp_path / "x", name, "k"))) as made:
        assert made.size == (400, 267)
        assert min(made.convert("RGB").getpixel((200, 100))) > 245


def test_picture_bomb(previews, tmp_path):
    Image.new("1", (20_000, 20_000)).save(tmp_path / "x", "PNG")
    with pytest.raises(AppError, match="too large"):
        go(previews.thumb(tmp_path / "x", "a.png", "k"))


# --- sound ---

@pytest.mark.parametrize("name,options", [
    ("a.wma", ["-f", "asf"]), ("a.aiff", ["-f", "aiff"]), ("a.caf", ["-f", "caf"]),
    ("a.ac3", ["-f", "ac3"]), ("a.au", ["-f", "au"]), ("a.mka", ["-f", "matroska"]),
    ("a.3ga", ["-c:a", "aac", "-f", "3gp"]),
])
def test_sound_becomes_mp3(previews, tmp_path, name, options):
    source = sound(tmp_path / "x", *options)
    file = go(previews.view(source, name, "k"))
    found = subprocess.run(["ffprobe", "-v", "error", "-show_entries",
                            "format=format_name,duration", "-of", "csv=p=0", file],
                           capture_output=True, text=True).stdout
    assert file.suffix == ".mp3"
    assert re.match(r"mp3,(0\.9|1\.)", found)


def test_playlist_posing_as_sound(previews, tmp_path):
    secret = sound(tmp_path / "secret.wav")
    (tmp_path / "x").write_text(f"ffconcat version 1.0\nfile '{secret}'\n")
    (tmp_path / "y").write_text(f"#EXTM3U\n#EXTINF:1,\n{secret}\n#EXT-X-ENDLIST\n")
    for source in ("x", "y"):
        with pytest.raises(AppError):
            go(previews.view(tmp_path / source, "a.wma", source))


# --- documents ---

def test_document_becomes_pdf(previews, tmp_path):
    document = docx.Document()
    document.add_paragraph("Hello from Word")
    Image.effect_noise((200, 200), 90).save(tmp_path / "p.png")
    document.add_picture(str(tmp_path / "p.png"))
    document.save(tmp_path / "x")
    file = go(previews.view(tmp_path / "x", "Résumé & 'co'.docx", "k"))
    assert file.suffix == ".pdf"
    assert "Hello from Word" in pdf_text(file)
    assert b"/Subtype/Image" in file.read_bytes()       # its own pictures still show


def test_slides_become_pdf(previews, tmp_path):
    slides = pptx.Presentation()
    slide = slides.slides.add_slide(slides.slide_layouts[5])
    slide.shapes.title.text = "Hello from PowerPoint"
    slides.save(tmp_path / "x")
    file = go(previews.view(tmp_path / "x", "a.pptx", "k"))
    assert "Hello from PowerPoint" in pdf_text(file)


def test_damaged_files(previews, tmp_path):
    (tmp_path / "x").write_bytes(b"PK\x03\x04" + os.urandom(3000))
    for name in ("a.docx", "a.wma"):
        with pytest.raises(AppError, match="damaged"):
            go(previews.view(tmp_path / "x", name, name))
    with pytest.raises(Exception):      # PreviewRoute turns any error into "damaged"
        go(previews.view(tmp_path / "x", "a.heic", "k"))
    with pytest.raises(Exception):
        go(previews.sheets(tmp_path / "x", "a.xlsx", "k"))
    with pytest.raises(AppError, match="can't be shown here"):
        go(previews.view(tmp_path / "x", "a.zip", "k"))


# --- what a hostile document must not manage ---

def linked_picture(folder, url):
    """A Word file whose picture is not inside it, but at `url`."""
    Image.effect_noise((200, 200), 90).save(folder / "p.png")
    document = docx.Document()
    document.add_picture(str(folder / "p.png"))
    document.save(folder / "whole.docx")
    with zipfile.ZipFile(folder / "whole.docx") as whole, zipfile.ZipFile(folder / "x", "w") as x:
        for part in whole.namelist():
            data = whole.read(part)
            if part == "word/_rels/document.xml.rels":
                data = re.sub(rb'Target="media/[^"]+"',
                              f'Target="{url}" TargetMode="External"'.encode(), data)
            x.writestr(part, data.replace(b"r:embed", b"r:link"))
    return folder / "x"


def test_linked_web_picture_is_not_fetched(previews, tmp_path):
    requests = []

    async def answer(reader, writer):
        requests.append(await reader.readline())
        writer.close()

    async def convert_it():
        server = await asyncio.start_server(answer, "127.0.0.1", 0)
        port = server.sockets[0].getsockname()[1]
        source = linked_picture(tmp_path, f"http://127.0.0.1:{port}/spy.png")
        await previews.view(source, "a.docx", "k")
    go(convert_it())
    assert requests == []


def test_linked_local_files_are_not_read(previews, tmp_path):
    source = linked_picture(tmp_path, (tmp_path / "p.png").as_uri())
    file = go(previews.view(source, "a.docx", "k1"))
    assert b"/Subtype/Image" not in file.read_bytes()

    names = "urn:oasis:names:tc:opendocument:xmlns"
    with zipfile.ZipFile(tmp_path / "y", "w") as book:
        book.writestr("mimetype", "application/vnd.oasis.opendocument.text")
        book.writestr("META-INF/manifest.xml", f"""<m:manifest xmlns:m="{names}:manifest:1.0">
            <m:file-entry m:full-path="/" m:media-type="application/vnd.oasis.opendocument.text"/>
            <m:file-entry m:full-path="content.xml" m:media-type="text/xml"/></m:manifest>""")
        book.writestr("content.xml", f"""<o:document-content o:version="1.2"
            xmlns:o="{names}:office:1.0" xmlns:t="{names}:text:1.0"
            xmlns:x="http://www.w3.org/1999/xlink"><o:body><o:text><t:p>mine</t:p>
            <t:section t:name="s"><t:section-source x:href="file:///etc/passwd"
            t:filter-name="Text"/><t:p>old</t:p></t:section></o:text></o:body>
            </o:document-content>""")
    file = go(previews.view(tmp_path / "y", "a.odt", "k2"))
    text = pdf_text(file)
    assert "mine" in text and "root:" not in text


def test_converters_do_not_see_our_passwords(tmp_path, monkeypatch):
    monkeypatch.setenv("APP_PASSWORD", "hunter2")
    go(run.run("sh", "-c", "env > seen; ulimit -v >> seen", cwd=tmp_path))
    seen = (tmp_path / "seen").read_text()
    assert "hunter2" not in seen and "unlimited" not in seen


def test_timeout_leaves_nothing_running(tmp_path, monkeypatch):
    monkeypatch.setattr(run, "TIMEOUT", 1)
    with pytest.raises(AppError, match="too large"):
        go(run.run("sh", "-c", "(sleep 3; touch alive) & sleep 30", cwd=tmp_path))
    time.sleep(3)
    assert not (tmp_path / "alive").exists()


# --- spreadsheets ---

def workbook(file):
    book = openpyxl.Workbook()
    first = book.active
    first.title = "Zeta & co"                       # not alphabetical, to check the order
    first["A1"], first["B1"], first["C2"] = 1234.5, 0.25, "two\nlines, \"quoted\""
    first["A1"].number_format, first["B1"].number_format = "#,##0.00", "0%"
    first["A3"] = "=A1*2"
    for title in ("Ünï 100%", "alpha", "a.b-c"):
        book.create_sheet(title)["A1"] = title
    long = book.create_sheet("long")
    for row in range(2100):
        long.append([row] * 105 if row == 0 else [row])
    book.save(file)


def check_workbook(sheets):
    assert [s["name"] for s in sheets] == ["Zeta & co", "Ünï 100%", "alpha", "a.b-c", "long"]
    assert sheets[0]["rows"] == [["1,234.50", "25%", ""], ["", "", 'two\nlines, "quoted"'],
                                 ["2469", "", ""]]
    assert sheets[0]["cut"] is False
    long = sheets[-1]
    assert (len(long["rows"]), len(long["rows"][0]), long["cut"]) == (2000, 100, True)


def test_new_and_old_excel(previews, tmp_path):
    workbook(tmp_path / "x")
    check_workbook(cells(previews.sheets(tmp_path / "x", "a.xlsx", "k1")))

    (tmp_path / "work").mkdir()
    (tmp_path / "x").rename(tmp_path / "x.xlsx")
    for old in ("xls", "ods"):
        made = go(convert.office(tmp_path / "x.xlsx", old, tmp_path / "work")) / f"x.{old}"
        check_workbook(cells(previews.sheets(made, f"a.{old}", old)))


@pytest.mark.parametrize("name,data,rows", [
    ("a.csv", "\ufeffname,town\nZoë,\"Łódź, PL\"\n,\n".encode(), [["name", "town"], ["Zoë", "Łódź, PL"]]),
    ("a.csv", "1,5;2,5\n3,5;4,5\n".encode(), [["1,5", "2,5"], ["3,5", "4,5"]]),
    ("a.csv", "caf\xe9,1,\n".encode("cp1252"), [["café", "1"]]),
    ("a.csv", "a\tb\n".encode("utf-16"), [["a", "b"]]),
    ("a.tsv", b"a,b\tc\n", [["a,b", "c"]]),
    ("a.csv", b"", []),
])
def test_csv(previews, tmp_path, name, data, rows):
    (tmp_path / "x").write_bytes(data)
    assert cells(previews.sheets(tmp_path / "x", name, "k")) == [
        {"name": "a", "rows": rows, "cut": False}]


def test_missing_programs_say_so(previews, tmp_path, monkeypatch):
    (tmp_path / "x").write_bytes(b"anything")
    monkeypatch.setenv("PATH", "/nowhere")
    with pytest.raises(AppError, match="isn't installed"):
        go(previews.view(tmp_path / "x", "a.docx", "k"))


def test_huge_picture_is_refused_before_it_fills_the_memory(previews, tmp_path):
    Image.new("1", (8000, 8000)).save(tmp_path / "x", "PNG")
    with pytest.raises(AppError, match="too large"):
        go(previews.thumb(tmp_path / "x", "a.png", "k"))


# --- the cache ---

def test_converted_once(previews, tmp_path, monkeypatch):
    calls = []
    original = convert.image
    monkeypatch.setattr(convert, "image", lambda *a: (calls.append(1), original(*a)))
    Image.new("RGB", (50, 50)).save(tmp_path / "x", "TIFF")
    assert previews.cached("k", "view") is None

    first, second = (go(previews.view(tmp_path / "x", "a.tif", "k")) for _ in "12")
    assert first == second == previews.cached("k", "view")
    assert len(calls) == 1
    assert previews.cached("k", "thumb") is None
    assert [f.name for f in previews.dir.iterdir()] == [first.name]     # no leftovers


def test_oldest_used_goes_first(tmp_path):
    Image.effect_noise((400, 400), 90).save(tmp_path / "x", "PNG")
    size = go(Previews(tmp_path / "c", 500_000_000).thumb(tmp_path / "x", "a.png", "0")).stat().st_size
    previews = Previews(tmp_path / "cache", max_bytes=int(size * 2.5))
    for key in ("a", "b"):
        os.utime(go(previews.thumb(tmp_path / "x", "a.png", key)), (time.time() - 60,) * 2)
    previews.cached("a", "thumb")                   # so "b" is now the oldest
    go(previews.thumb(tmp_path / "x", "a.png", "c"))
    assert previews.cached("a", "thumb") and previews.cached("c", "thumb")
    assert previews.cached("b", "thumb") is None
