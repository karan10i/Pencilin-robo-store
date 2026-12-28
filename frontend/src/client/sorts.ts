import type { Item } from "../api/types";

const names = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

/** The ways to sort a list of files. */
export const sorts: Record<string, { label: string; compare: (a: Item, b: Item) => number }> = {
  name: { label: "Name, A to Z", compare: (a, b) => names.compare(a.name, b.name) },
  nameDown: { label: "Name, Z to A", compare: (a, b) => names.compare(b.name, a.name) },
  newest: { label: "Newest first", compare: (a, b) => Date.parse(b.modified) - Date.parse(a.modified) },
  oldest: { label: "Oldest first", compare: (a, b) => Date.parse(a.modified) - Date.parse(b.modified) },
  largest: { label: "Largest first", compare: (a, b) => b.size - a.size },
  smallest: { label: "Smallest first", compare: (a, b) => a.size - b.size },
};
