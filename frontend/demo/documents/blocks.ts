// A document as a list of simple blocks, read from HTML. The samples are written that way, and mammoth
// gives the content of a Word file that way. pdf.ts and docx.ts write the blocks out again.
export interface Run {
  text: string; // "\n" is a new line
  bold: boolean;
  italic: boolean;
}

export type Block =
  | { type: "heading"; level: number; runs: Run[] }
  | { type: "paragraph"; runs: Run[] }
  | { type: "item"; marker: string; depth: number; runs: Run[] }
  | { type: "table"; rows: Run[][][] }
  | { type: "picture"; data: string } // a data: address
  | { type: "page-break" };

export function readBlocks(html: string): Block[] {
  // This document has no window: nothing in it runs or loads.
  const body = new DOMParser().parseFromString(html, "text/html").body;
  const blocks: Block[] = [];
  readChildren(body, blocks, 0);
  return blocks;
}

function readChildren(parent: Element, blocks: Block[], depth: number) {
  for (const element of parent.children) {
    const tag = element.tagName;
    if (/^H[1-6]$/.test(tag)) addText(element, blocks, (runs) => ({ type: "heading", level: Number(tag[1]), runs }));
    else if (tag === "P") addText(element, blocks, (runs) => ({ type: "paragraph", runs }));
    else if (tag === "HR") blocks.push({ type: "page-break" });
    else if (tag === "UL" || tag === "OL") readList(element, blocks, depth);
    else if (tag === "TABLE") {
      const rows = [...(element as HTMLTableElement).rows].map((row) => [...row.cells].map((cell) => runsOf(cell)));
      if (rows.length > 0) blocks.push({ type: "table", rows });
    } else readChildren(element, blocks, depth);
  }
}

function readList(list: Element, blocks: Block[], depth: number) {
  let number = 1;
  for (const item of list.children) {
    const marker = list.tagName === "OL" ? `${number++}.` : "•";
    addText(item, blocks, (runs) => ({ type: "item", marker, depth, runs }));
    for (const inner of item.children) if (/^[UO]L$/.test(inner.tagName)) readList(inner, blocks, depth + 1);
  }
}

/** The text, a page break inside it, and then its pictures. */
function addText(element: Element, blocks: Block[], make: (runs: Run[]) => Block) {
  const runs = runsOf(element);
  if (element.querySelector("hr")) blocks.push({ type: "page-break" });
  if (runs.some((run) => run.text.trim())) blocks.push(make(runs));
  for (const picture of element.querySelectorAll("img")) blocks.push({ type: "picture", data: picture.src });
}

function runsOf(node: Node, bold = false, italic = false): Run[] {
  return [...node.childNodes].flatMap((child): Run[] => {
    if (child.nodeType === Node.TEXT_NODE) return [{ text: child.textContent!.replace(/[\s]+/g, " "), bold, italic }];
    if (!(child instanceof Element) || /^([UO]L|IMG|HR)$/.test(child.tagName)) return []; // read on their own
    if (child.tagName === "BR") return [{ text: "\n", bold, italic }];
    const runs = runsOf(child, bold || /^(STRONG|B|TH)$/.test(child.tagName), italic || /^(EM|I)$/.test(child.tagName));
    return child.tagName === "P" ? [...runs, { text: "\n", bold, italic }] : runs; // several paragraphs in a cell
  });
}
