/** 1234567 → "1.2 MB". Counts in thousands, like the plan sizes. */
export function formatSize(bytes: number): string {
  const units = ["bytes", "KB", "MB", "GB", "TB"];
  if (bytes === 1) return "1 byte";
  let n = bytes;
  let unit = 0;
  while (n >= 999.5 && unit < units.length - 1) {
    n /= 1000;
    unit++;
  }
  const digits = unit === 0 || n >= 99.95 ? 0 : 1;
  return `${n.toLocaleString("en-IN", { maximumFractionDigits: digits })} ${units[unit]}`;
}

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** ["a", "b", "c"] → "a, b and c" */
export const list = (words: string[]) => new Intl.ListFormat("en-GB").format(words);

/** What kind of file it is, for people: "PDF", "Word", or the extension. */
export function typeOf(name: string): string {
  const extension = name.includes(".") ? name.slice(name.lastIndexOf(".") + 1).toLowerCase() : "";
  if (extension === "doc" || extension === "docx") return "Word";
  return extension.toUpperCase().slice(0, 5) || "File";
}

/** count(1, "file") → "1 file", count(3, "file") → "3 files" */
export const count = (n: number, word: string) => `${n.toLocaleString("en-IN")} ${word}${n === 1 ? "" : "s"}`;
