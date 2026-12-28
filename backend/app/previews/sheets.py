"""Spreadsheets become plain rows of text: [{"name", "rows", "cut"}], one entry per sheet."""
import asyncio
import codecs
import csv
import io
import zipfile
from pathlib import Path
from xml.parsers import expat

from .convert import office

MAX_SHEETS = 50
MAX_ROWS = 2000
MAX_COLUMNS = 100
MAX_BYTES = 4_000_000       # read from each sheet at most
MAX_XML = 300_000_000
csv.field_size_limit(MAX_BYTES)

# Every sheet as its own comma-separated UTF-8 file, with values as shown in the cells.
# https://help.libreoffice.org/latest/en-US/text/shared/guide/csv_params.html
CSV_EXPORT = "csv:Text - txt - csv (StarCalc):44,34,76,1,,0,false,true,true,false,false,-1"


async def workbook(source: Path, work: Path) -> list[dict]:
    """Excel and OpenDocument files, through LibreOffice."""
    names = await asyncio.to_thread(_sheet_names, source)
    if not names:
        # Old Excel files: convert to a format we can read the order of the sheets from.
        folder = await office(source, "ods", work)
        source = (folder / "source.ods").replace(work / "source.ods")
        names = await asyncio.to_thread(_sheet_names, source)
    folder = await office(source, CSV_EXPORT, work)
    # LibreOffice writes source-<sheet name>.csv for each sheet.
    files = {file.stem.removeprefix("source-"): file for file in folder.iterdir()}
    names = [name for name in names if name in files][:MAX_SHEETS]
    return await asyncio.to_thread(lambda: [read_csv(files[name], name, ",") for name in names])


def _sheet_names(source: Path) -> list[str]:
    """Names in the order of the tabs, or nothing if this can't read the file.
    The list may hold other names too."""
    names = {}      # a dict, to drop repeats and keep the order

    def start(tag: str, attributes: dict) -> None:
        if tag.endswith("}sheet"):          # Excel
            names[attributes.get("name")] = None
        elif tag.endswith("}table"):        # OpenDocument
            names.update({value: None for key, value in attributes.items()
                          if key.endswith("}name")})

    parser = expat.ParserCreate(namespace_separator="}")
    parser.StartElementHandler = start
    if not zipfile.is_zipfile(source):      # an older format, or encrypted
        return []
    with zipfile.ZipFile(source) as book:
        for part in ("xl/workbook.xml", "content.xml"):
            if part in book.namelist() and book.getinfo(part).file_size <= MAX_XML:
                with book.open(part) as xml:
                    parser.ParseFile(xml)
                break
    return list(names)


def read_csv(file: Path, name: str, delimiter: str | None = None) -> dict:
    """Read one sheet. Without a `delimiter` it is worked out from the first lines."""
    with file.open("rb") as raw:
        data = raw.read(MAX_BYTES)
        cut = bool(raw.read(1))
    text = _decode(data)
    reader = csv.reader(io.StringIO(text, newline=""), delimiter=delimiter or _delimiter(text))
    rows = []
    for row in reader:
        if len(rows) == MAX_ROWS:
            cut = cut or any(row)
            break
        cut = cut or any(row[MAX_COLUMNS:])
        rows.append(row[:MAX_COLUMNS])
    while rows and not any(rows[-1]):
        rows.pop()
    width = max((i + 1 for row in rows for i, cell in enumerate(row) if cell), default=0)
    return {"name": name, "rows": [(row + [""] * width)[:width] for row in rows], "cut": cut}


def _decode(data: bytes) -> str:
    if data.startswith((codecs.BOM_UTF16_LE, codecs.BOM_UTF16_BE)):
        return data.decode("utf-16", errors="replace")
    # The incremental decoder accepts a last letter that was cut in half.
    text = codecs.getincrementaldecoder("utf-8-sig")(errors="replace").decode(data)
    if "\ufffd" in text and "\ufffd".encode() not in data:      # not UTF-8: an older Windows file
        return data.decode("cp1252", errors="replace")
    return text


def _delimiter(text: str) -> str:
    """The separator that splits the first lines into equally many cells."""
    lines = text[:20_000].splitlines()[:20]

    def widths(delimiter: str) -> list[int]:
        return [len(row) for row in csv.reader(lines, delimiter=delimiter) if row]

    # Comma comes last: "1,5;2,5" is two numbers in much of Europe.
    for delimiter in ";\t|,":
        if len(set(widths(delimiter))) == 1 and widths(delimiter)[0] > 1:
            return delimiter
    return max(",;\t|", key=lambda delimiter: sum(widths(delimiter)))
