// Writes blocks as a small Word file, so that the samples are real files that Word opens.
import type { Block, Run } from "./blocks";
import { zip } from "./zip";

const WORD = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const RELATIONS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PACKAGE = "http://schemas.openxmlformats.org/package/2006";
const TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml";

const escape = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;");

function run({ text, bold, italic }: Run): string {
  const look = `${bold ? "<w:b/>" : ""}${italic ? "<w:i/>" : ""}`;
  const content = text === "\n" ? "<w:br/>" : `<w:t xml:space="preserve">${escape(text)}</w:t>`;
  return `<w:r><w:rPr>${look}</w:rPr>${content}</w:r>`;
}

const paragraph = (runs: Run[], look = "") => `<w:p><w:pPr>${look}</w:pPr>${runs.map(run).join("")}</w:p>`;

function table(rows: Run[][][]): string {
  const width = Math.floor(9000 / rows[0].length);
  const borders = ["top", "left", "bottom", "right", "insideH", "insideV"]
    .map((side) => `<w:${side} w:val="single" w:sz="4" w:color="999999"/>`)
    .join("");
  const cell = (runs: Run[]) => `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/></w:tcPr>${paragraph(runs)}</w:tc>`;
  return (
    `<w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/><w:tblBorders>${borders}</w:tblBorders></w:tblPr>` +
    `<w:tblGrid>${`<w:gridCol w:w="${width}"/>`.repeat(rows[0].length)}</w:tblGrid>` +
    rows.map((row) => `<w:tr>${row.map(cell).join("")}</w:tr>`).join("") +
    "</w:tbl>"
  );
}

function write(block: Block): string {
  switch (block.type) {
    case "heading":
      return paragraph(block.runs, `<w:pStyle w:val="Heading${block.level}"/>`);
    case "paragraph":
      return paragraph(block.runs);
    case "item": {
      const list = block.marker === "•" ? 1 : 2;
      return paragraph(
        block.runs,
        `<w:pStyle w:val="ListParagraph"/><w:numPr><w:ilvl w:val="0"/><w:numId w:val="${list}"/></w:numPr>`,
      );
    }
    case "table":
      return table(block.rows) + paragraph([]);
    case "page-break":
      return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
    case "picture":
      return ""; // the samples have none
  }
}

const heading = (level: number, size: number) =>
  `<w:style w:type="paragraph" w:styleId="Heading${level}"><w:name w:val="heading ${level}"/><w:basedOn w:val="Normal"/>` +
  `<w:pPr><w:keepNext/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="${level - 1}"/></w:pPr>` +
  `<w:rPr><w:b/><w:sz w:val="${size}"/></w:rPr></w:style>`;

const list = (id: number, format: string, text: string) =>
  `<w:abstractNum w:abstractNumId="${id}"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="${format}"/>` +
  `<w:lvlText w:val="${text}"/><w:pPr><w:ind w:left="600" w:hanging="360"/></w:pPr></w:lvl></w:abstractNum>`;

export function writeDocx(blocks: Block[]): Blob {
  const files: Record<string, string> = {
    "[Content_Types].xml":
      `<Types xmlns="${PACKAGE}/content-types">` +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      `<Override PartName="/word/document.xml" ContentType="${TYPE}.document.main+xml"/>` +
      `<Override PartName="/word/styles.xml" ContentType="${TYPE}.styles+xml"/>` +
      `<Override PartName="/word/numbering.xml" ContentType="${TYPE}.numbering+xml"/></Types>`,
    "_rels/.rels":
      `<Relationships xmlns="${PACKAGE}/relationships">` +
      `<Relationship Id="r1" Type="${RELATIONS}/officeDocument" Target="word/document.xml"/></Relationships>`,
    "word/_rels/document.xml.rels":
      `<Relationships xmlns="${PACKAGE}/relationships">` +
      `<Relationship Id="r1" Type="${RELATIONS}/styles" Target="styles.xml"/>` +
      `<Relationship Id="r2" Type="${RELATIONS}/numbering" Target="numbering.xml"/></Relationships>`,
    "word/styles.xml":
      `<w:styles ${WORD}><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/>` +
      '<w:pPr><w:spacing w:after="120"/></w:pPr><w:rPr><w:sz w:val="23"/></w:rPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="List Paragraph"/><w:basedOn w:val="Normal"/></w:style>' +
      `${heading(1, 46)}${heading(2, 31)}${heading(3, 26)}</w:styles>`,
    "word/numbering.xml":
      `<w:numbering ${WORD}>${list(1, "bullet", "•")}${list(2, "decimal", "%1.")}` +
      '<w:num w:numId="1"><w:abstractNumId w:val="1"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="2"/></w:num></w:numbering>',
    "word/document.xml": `<w:document ${WORD}><w:body>${blocks.map(write).join("")}</w:body></w:document>`,
  };
  return zip(
    Object.entries(files).map(([path, xml]) => ({
      path,
      bytes: new TextEncoder().encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>${xml}`),
    })),
    `${TYPE}.document`,
  );
}
