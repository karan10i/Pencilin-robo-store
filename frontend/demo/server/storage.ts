// One customer's files, with the rules and messages of backend/app/storage/base.py.
import type { Conflict, Item, Kind, View } from "../../src/api/types";
import { sampleFiles } from "../documents/samples";
import { ALLOWED_TYPES, GB, MAX_UPLOAD_MB, PLAN_GB } from "./config";
import { refuse } from "./errors";

interface Entry {
  data: Blob | null; // null: a folder
  modified: string;
}

const parentOf = (path: string) => path.slice(0, path.lastIndexOf("/")) || "/";
const nameOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);
const extensionOf = (path: string) => /[^/](\.[^./]*)$/.exec(path)?.[1].toLowerCase() ?? "";
const isInside = (path: string, folder: string) => `${path}/`.startsWith(`${folder}/`); // or the same

const gone = () => refuse(404, "That file or folder no longer exists.");
const taken = () => refuse(409, "Something with that name already exists there.");

function cleanPath(path: string): string {
  const parts = path.split("/").filter(Boolean);
  for (const part of parts) {
    if (part === "." || part === ".." || /[\x00-\x1f\x7f\\]/.test(part)) refuse(400, "That name can't be used.");
    if (new TextEncoder().encode(part).length > 215) refuse(400, "That name is too long.");
  }
  return "/" + parts.join("/");
}

function toItem(path: string, { data, modified }: Entry): Item {
  const readable = data !== null && ALLOWED_TYPES.includes(extensionOf(path));
  const kind: Kind = !data ? "folder" : readable ? "document" : "other";
  const view: View | null = readable ? "pdf" : null;
  return { name: nameOf(path), path, dir: !data, size: data?.size ?? 0, modified, kind, view };
}

export class Storage {
  readonly limit = PLAN_GB * GB;
  private entries = new Map<string, Entry>();

  constructor() {
    for (const { path, data, daysAgo } of sampleFiles()) {
      this.write(path, data, new Date(Date.now() - daysAgo * 86_400_000));
    }
  }

  // --- reading ---

  used = () => [...this.entries.values()].reduce((sum, e) => sum + (e.data?.size ?? 0), 0);

  /** Folders first, then by name. */
  list(folder: string): { path: string; items: Item[] } {
    const path = cleanPath(folder);
    if (path !== "/" && this.entries.get(path)?.data !== null) gone();
    const items = this.items().filter((item) => parentOf(item.path) === path);
    const name = (item: Item) => item.name.toLowerCase();
    items.sort((a, b) => Number(b.dir) - Number(a.dir) || (name(a) < name(b) ? -1 : 1));
    return { path, items };
  }

  /** Items whose path has every word, of one kind if given. Newest first. */
  search(words: string, kind: string): { items: Item[]; total: number } {
    const wanted = words.toLowerCase().split(/\s+/);
    const found = this.items()
      .filter((i) => (!kind || i.kind === kind) && wanted.every((word) => i.path.toLowerCase().includes(word)))
      .sort((a, b) => (a.modified < b.modified ? 1 : -1));
    return { items: found.slice(0, 500), total: found.length };
  }

  folders = () => ["/", ...this.items().filter((i) => i.dir).map((i) => i.path).sort()];
  taken = (paths: string[]) => paths.filter((path) => this.entries.has(path));
  file = (path: string): Blob => this.entries.get(cleanPath(path))?.data ?? gone();

  /** Every file and folder in a folder, by its path from there. */
  inside(folder: string): { path: string; data: Blob | null }[] {
    const above = parentOf(folder) === "/" ? "/" : `${parentOf(folder)}/`;
    return [...this.entries]
      .filter(([path]) => isInside(path, folder))
      .map(([path, { data }]) => ({ path: path.slice(above.length), data }));
  }

  // --- changing ---

  makeFolder(target: string) {
    const path = cleanPath(target);
    this.mustBeFree(path);
    if (parentOf(path) !== "/" && this.entries.get(parentOf(path))?.data !== null) gone();
    this.entries.set(path, { data: null, modified: new Date().toISOString() });
  }

  remove(target: string) {
    const path = cleanPath(target);
    this.mustExist(path);
    for (const key of [...this.entries.keys()]) if (isInside(key, path)) this.entries.delete(key);
  }

  move(from: string, to: string) {
    const path = cleanPath(from);
    const target = cleanPath(to);
    if (isInside(target, path)) refuse(400, "A folder can't be moved into itself.");
    this.mustExist(path);
    this.mustBeFree(target);
    if (parentOf(target) !== "/" && this.entries.get(parentOf(target))?.data !== null) gone();
    for (const [key, entry] of [...this.entries]) {
      if (!isInside(key, path)) continue;
      this.entries.delete(key);
      this.entries.set(target + key.slice(path.length), entry);
    }
  }

  /** Stores a file and returns the path it got. */
  upload(wanted: string, data: Blob, conflict: Conflict): string {
    let path = cleanPath(wanted);
    if (!ALLOWED_TYPES.includes(extensionOf(path))) {
      refuse(415, `Only these files can be added for now: ${ALLOWED_TYPES.join(", ")}`);
    }
    if (data.size > MAX_UPLOAD_MB * 1_000_000) refuse(413, `One file can be at most ${MAX_UPLOAD_MB} MB.`);
    if (conflict === "rename" && this.entries.has(path)) path = this.freeName(path);
    const old = conflict === "replace" ? this.entries.get(path)?.data : undefined;
    if (!old) this.mustBeFree(path);
    if (data.size > this.limit - this.used() + (old?.size ?? 0)) {
      refuse(413, "There isn't enough space left in your plan.");
    }
    this.write(path, data);
    return path;
  }

  // --- inside ---

  private items = () => [...this.entries].map(([path, entry]) => toItem(path, entry));

  private write(path: string, data: Blob, date = new Date()) {
    const modified = date.toISOString();
    for (let folder = parentOf(path); folder !== "/"; folder = parentOf(folder)) {
      const there = this.entries.get(folder);
      if (there?.data) taken(); // a file has the folder's name
      if (!there) this.entries.set(folder, { data: null, modified });
    }
    this.entries.set(path, { data, modified });
  }

  private mustExist(path: string) {
    if (path === "/") refuse(400, "The main folder can't be changed.");
    if (!this.entries.has(path)) gone();
  }

  private mustBeFree(path: string) {
    if (path === "/") refuse(400, "It needs a name.");
    if (this.entries.has(path)) taken();
  }

  /** "plan.pdf" becomes "plan (1).pdf", or the next number that is free. */
  private freeName(path: string): string {
    const extension = extensionOf(path);
    const stem = path.slice(0, path.length - extension.length);
    let n = 1;
    while (this.entries.has(`${stem} (${n})${extension}`)) n++;
    return `${stem} (${n})${extension}`;
  }
}
