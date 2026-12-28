// Writes blocks as a PDF with A4 pages and a contents list made of the headings.
import { jsPDF } from "jspdf";
import type { Block, Run } from "./blocks";

const PAGE = { width: 210, height: 297, side: 25, top: 25, bottom: 25 }; // millimetres
const TEXT_WIDTH = PAGE.width - 2 * PAGE.side;
const MM_PER_POINT = 25.4 / 72;
const LINE = 1.4; // line height, times the text size
const BODY = 11.5; // points
const HEADINGS = [23, 15.5, 13]; // points, by level

interface Options {
  title: string;
  footer?: string; // on every page
}

interface Piece extends Run {
  width: number;
}

export function writePdf(blocks: Block[], { title, footer }: Options): Blob {
  const doc = new jsPDF();
  doc.setProperties({ title });
  const above: { level: number; entry: unknown }[] = []; // the headings that the next one can belong to
  let y = PAGE.top;

  const newPage = () => {
    doc.addPage();
    y = PAGE.top;
  };
  /** Starts a new page when there is no room for something this high. */
  const need = (height: number) => {
    if (y + height > PAGE.height - PAGE.bottom && y > PAGE.top) newPage();
  };

  const useFont = (run: Run, size: number, family: string) => {
    const style = `${run.bold ? "bold" : ""}${run.italic ? "italic" : ""}` || "normal";
    doc.setFont(family, style).setFontSize(size);
  };

  /** Breaks text into lines. Spaces stay with the word before them. */
  function linesOf(runs: Run[], width: number, size: number, family: string): Piece[][] {
    const lines: Piece[][] = [[]];
    let used = 0;
    const add = (run: Run, text: string) => {
      const piece = { ...run, text, width: doc.getTextWidth(text) };
      const visible = doc.getTextWidth(text.trimEnd());
      if (used + visible > width && used > 0) {
        lines.push([]);
        used = 0;
      }
      lines.at(-1)!.push(piece);
      used += piece.width;
    };
    for (const run of runs) {
      useFont(run, size, family);
      for (const word of run.text.match(/\n|[^\s]+ *| +/g) ?? []) {
        if (word === "\n") {
          lines.push([]);
          used = 0;
        } else if (doc.getTextWidth(word.trimEnd()) <= width) {
          if (used > 0 || word.trim()) add(run, word);
        } else for (const letter of word) add(run, letter); // longer than a line, such as a web address
      }
    }
    while (lines.length > 1 && lines.at(-1)!.length === 0) lines.pop();
    return lines;
  }

  function drawLine(line: Piece[], x: number, baseline: number, size: number, family: string) {
    for (const piece of line) {
      useFont(piece, size, family);
      doc.text(piece.text, x, baseline);
      x += piece.width;
    }
  }

  function drawText(runs: Run[], { size = BODY, family = "times", indent = 0, marker = "" } = {}) {
    const height = size * MM_PER_POINT * LINE;
    linesOf(runs, TEXT_WIDTH - indent, size, family).forEach((line, i) => {
      need(height);
      const baseline = y + height * 0.75;
      if (i === 0 && marker) {
        useFont({ text: "", bold: false, italic: false }, size, family);
        doc.text(marker, PAGE.side + indent - 6, baseline);
      }
      drawLine(line, PAGE.side + indent, baseline, size, family);
      y += height;
    });
  }

  function drawHeading(level: number, runs: Run[]) {
    const size = HEADINGS[level - 1] ?? HEADINGS.at(-1)!;
    if (y > PAGE.top) y += size * 0.3;
    need(size * MM_PER_POINT * LINE + 18); // together with the first lines below it
    while (above.length > 0 && above.at(-1)!.level >= level) above.pop();
    const text = runs.map((run) => run.text).join("").trim();
    const entry = doc.outline.add(above.at(-1)?.entry ?? null, text, { pageNumber: doc.getNumberOfPages() });
    above.push({ level, entry });
    drawText(runs.map((run) => ({ ...run, bold: true })), { size, family: "helvetica" });
    y += size * 0.12;
  }

  function drawTable(rows: Run[][][]) {
    const columns = Math.max(...rows.map((row) => row.length));
    const width = TEXT_WIDTH / columns;
    const padding = 2;
    const size = Math.min(BODY - 1, columns > 5 ? 8 : BODY);
    const height = size * MM_PER_POINT * LINE;
    for (const row of rows) {
      const cells = row.map((cell) => linesOf(cell, width - 2 * padding, size, "times"));
      // A cell can be longer than a page: then the row goes on on the next one.
      for (let from = 0, left = Math.max(1, ...cells.map((lines) => lines.length)); left > 0; ) {
        need(Math.min(left, 4) * height + 2 * padding);
        const room = Math.max(1, Math.floor((PAGE.height - PAGE.bottom - y - 2 * padding) / height));
        const count = Math.min(left, room);
        cells.forEach((lines, column) => {
          const x = PAGE.side + column * width;
          doc.setDrawColor(150).rect(x, y, width, count * height + 2 * padding);
          lines.slice(from, from + count).forEach((line, i) => {
            drawLine(line, x + padding, y + padding + height * (i + 0.75), size, "times");
          });
        });
        y += count * height + 2 * padding;
        from += count;
        left -= count;
      }
    }
    y += 4;
  }

  function drawPicture(data: string) {
    const real = doc.getImageProperties(data);
    const natural = (real.width * 25.4) / 96;
    const scale = Math.min(1, TEXT_WIDTH / natural, 200 / ((real.height * 25.4) / 96));
    const width = natural * scale;
    const height = (width * real.height) / real.width;
    need(height);
    doc.addImage(data, real.fileType, PAGE.side, y, width, height);
    y += height + 4;
  }

  for (const block of blocks) {
    if (block.type === "page-break") {
      if (y > PAGE.top) newPage();
    } else if (block.type === "heading") drawHeading(block.level, block.runs);
    else if (block.type === "table") drawTable(block.rows);
    else if (block.type === "picture") {
      try {
        drawPicture(block.data);
      } catch {
        drawText([{ text: "[A picture that the trial can't show]", bold: false, italic: true }]);
      }
    } else if (block.type === "item") {
      drawText(block.runs, { indent: 7 + block.depth * 7, marker: block.marker });
      y += 1;
    } else {
      drawText(block.runs);
      y += 2.5;
    }
  }

  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page).setFont("helvetica", "normal").setFontSize(8).setTextColor(100);
    if (footer) doc.text(footer, PAGE.side, PAGE.height - 12);
    doc.text(String(page), PAGE.width - PAGE.side, PAGE.height - 12, { align: "right" });
  }
  return doc.output("blob");
}
