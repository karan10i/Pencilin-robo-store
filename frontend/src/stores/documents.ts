// The documents opened in this session, so opening one again needs no download. They are only in the memory
// of this tab: never add zustand's "persist" here. session.ts clears them when the session ends.
import { create } from "zustand";
import { api, ApiError } from "../api/client";
import type { Item } from "../api/types";

const MAX_BYTES = 100_000_000; // for all of them together

interface Kept {
  modified: string;
  bytes: Uint8Array<ArrayBuffer>;
}

interface OpenOptions {
  signal: AbortSignal;
  onProgress: (percent: number) => void;
}

interface Documents {
  kept: Map<string, Kept>; // by path, the one used longest ago first
  /** The bytes of a document, from memory or else from the server. They belong to the store: change only a copy. */
  open: (item: Item, options: OpenOptions) => Promise<Uint8Array<ArrayBuffer>>;
  /** After a file or folder was deleted, moved or replaced. */
  forget: (path: string) => void;
  clear: () => void;
}

export const useDocuments = create<Documents>((set, get) => ({
  kept: new Map(),

  open: async (item, options) => {
    const { kept } = get();
    let found = kept.get(item.path);
    if (found?.modified !== item.modified) {
      found = { modified: item.modified, bytes: await download(item.path, options) };
    }
    // If the session ended meanwhile, clear() has put another map in the store, and this one is gone.
    kept.delete(item.path);
    if (found.bytes.length <= MAX_BYTES) {
      kept.set(item.path, found); // at the end: used last
      makeRoom(kept);
    }
    return found.bytes;
  },

  forget: (path) => {
    const { kept } = get();
    for (const key of [...kept.keys()]) {
      if (`${key}/`.startsWith(`${path}/`)) kept.delete(key); // itself, or something inside this folder
    }
  },

  clear: () => set({ kept: new Map() }),
}));

function makeRoom(kept: Map<string, Kept>) {
  let total = 0;
  for (const { bytes } of kept.values()) total += bytes.length;
  for (const [path, { bytes }] of kept) {
    if (total <= MAX_BYTES) return;
    kept.delete(path);
    total -= bytes.length;
  }
}

async function download(path: string, { signal, onProgress }: OpenOptions): Promise<Uint8Array<ArrayBuffer>> {
  const response = await api.document(path, signal);
  const size = Number(response.headers.get("Content-Length")); // 0 when the server doesn't say
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let got = 0;
  try {
    const reader = response.body!.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
      got += value.length;
      if (size) onProgress(Math.min(100, Math.floor((got / size) * 100)));
    }
  } catch (e) {
    if (signal.aborted) throw e;
    throw new ApiError(0, "The connection was lost while opening this document. Close it and try again.");
  }
  const bytes = new Uint8Array(got); // not a Blob, because browsers may write large ones to the disk
  let at = 0;
  for (const part of parts) {
    bytes.set(part, at);
    at += part.length;
  }
  return bytes;
}
