// What the server's LibreOffice does in the real app: gives the reader a PDF. A browser can't do that, so
// here a Word file becomes a simpler PDF, and every page of it says so.
import mammoth from "mammoth";
import { refuse } from "../server/errors";
import { readBlocks, type Block, type Run } from "./blocks";
import { writePdf } from "./pdf";

const FOOTER = "Trial: a simplified view of the Word file. The real app shows its full layout.";

const done = new WeakMap<Blob, Blob>(); // each file is converted only once, as on the server

export async function readablePdf(path: string, file: Blob): Promise<Blob> {
  if (/\.pdf$/i.test(path)) return file;
  if (/\.doc$/i.test(path)) {
    refuse(422, "The trial can't show old Word files (.doc). The real app can. You can still download it.");
  }
  const pdf = done.get(file) ?? (await fromWord(path, file));
  done.set(file, pdf);
  return pdf;
}

async function fromWord(path: string, file: Blob): Promise<Blob> {
  const arrayBuffer = await file.arrayBuffer();
  const { value: html } = await mammoth
    .convertToHtml({ arrayBuffer }, { styleMap: ["p[style-name='Title'] => h1:fresh", "br[type='page'] => hr"] })
    .catch(() =>
      refuse(422, "This file is damaged or uses a password, so it can't be shown. You can still download it."),
    );
  const title = path.slice(path.lastIndexOf("/") + 1);
  return writePdf(readBlocks(html).map(onlyKnownLetters), { title, footer: FOOTER });
}

// The fonts every PDF reader has know only the letters of western European languages.
const REPLACED: Record<string, string> = {
  "₹": "Rs. ",
  "→": "->",
  "←": "<-",
  "≤": "<=",
  "≥": ">=",
  "−": "-",
  "‑": "-",
  "☐": "[ ]",
  "☑": "[x]",
  "☒": "[x]",
  "\u00a0": " ",
  "\u202f": " ",
  "\u2009": " ",
  "\t": " ",
};
const KNOWN = /^[\n\x20-\x7e\xa1-\xff€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]$/;
const INVISIBLE = /[\u00ad\u200b-\u200f\u2060\ufe0f\ufeff]/g;

function onlyKnownLetters(block: Block): Block {
  if (block.type === "page-break" || block.type === "picture") return block;
  if (block.type === "table") return { ...block, rows: block.rows.map((row) => row.map((cell) => cell.map(known))) };
  return { ...block, runs: block.runs.map(known) };
}

function known(run: Run): Run {
  const letters = Array.from(run.text.normalize("NFC").replace(INVISIBLE, ""), (letter) => {
    if (letter in REPLACED) return REPLACED[letter];
    if (KNOWN.test(letter)) return letter;
    if (!/[\p{L}\p{M}\p{N}]/u.test(letter)) return "[?]"; // a sign, such as an emoji
    return refuse(
      422,
      "This Word file has letters that the trial can't draw. The real app can show them. You can still download it, or try it as a PDF.",
    );
  });
  return { ...run, text: letters.join("") };
}
