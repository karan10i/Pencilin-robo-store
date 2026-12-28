// Writes a zip that isn't compressed: for downloading a folder, and for Word files, which are zips inside.
export interface ZipEntry {
  path: string; // "Documents/letter.docx", or "Documents/" for a folder
  bytes: Uint8Array;
}

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let bit = 0; bit < 8; bit++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1;
  return n;
});

function checksum(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

const SHORT = 2;
const LONG = 4;

/** Numbers as a zip wants them: [value, how many bytes]. */
function pack(...fields: [value: number, size: number][]): Uint8Array<ArrayBuffer> {
  const view = new DataView(new ArrayBuffer(fields.reduce((sum, [, size]) => sum + size, 0)));
  let at = 0;
  for (const [value, size] of fields) {
    if (size === SHORT) view.setUint16(at, value, true);
    else view.setUint32(at, value, true);
    at += size;
  }
  return new Uint8Array(view.buffer);
}

const UTF8_NAMES = 0x0800;
const FIRST_OF_1980 = 0x21; // the earliest date a zip can have

export function zip(entries: ZipEntry[], type = "application/zip"): Blob {
  const parts: BlobPart[] = [];
  const list: BlobPart[] = [];
  let at = 0;
  let listSize = 0;
  for (const { path, bytes } of entries) {
    const name = new TextEncoder().encode(path);
    const about: [number, number][] = [
      [20, SHORT], // the version needed to open it
      [UTF8_NAMES, SHORT],
      [0, SHORT], // not compressed
      [0, SHORT],
      [FIRST_OF_1980, SHORT],
      [checksum(bytes), LONG],
      [bytes.length, LONG],
      [bytes.length, LONG],
      [name.length, SHORT],
      [0, SHORT],
    ];
    const header = pack([0x04034b50, LONG], ...about);
    parts.push(header, name, bytes as BlobPart);
    const line = pack([0x02014b50, LONG], [20, SHORT], ...about, [0, SHORT], [0, SHORT], [0, SHORT], [0, LONG], [at, LONG]);
    list.push(line, name);
    listSize += line.length + name.length;
    at += header.length + name.length + bytes.length;
  }
  const n = entries.length;
  const end = pack([0x06054b50, LONG], [0, SHORT], [0, SHORT], [n, SHORT], [n, SHORT], [listSize, LONG], [at, LONG], [0, SHORT]);
  return new Blob([...parts, ...list, end], { type });
}
