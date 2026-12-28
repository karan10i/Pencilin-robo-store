import type { Item } from "../../api/types";

// The page you stopped at, kept in this browser for each document. The key is a number made from the
// path and date, so that no file names stay behind on a shared computer.
function keyOf(item: Item): string {
  let hash = 0;
  for (const letter of item.path + item.modified) hash = (Math.imul(hash, 31) + letter.codePointAt(0)!) | 0;
  return `page-${hash}`;
}

export const lastPage = (item: Item) => Number(localStorage.getItem(keyOf(item))) || 1;

export function rememberPage(item: Item, page: number) {
  if (page > 1) localStorage.setItem(keyOf(item), String(page));
  else localStorage.removeItem(keyOf(item));
}
