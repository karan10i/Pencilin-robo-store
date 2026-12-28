/** A file to upload and its path below the folder it goes into, such as "Goa/beach.jpg". */
export interface Picked {
  file: File;
  path: string;
}

/** Files from <input type="file">. A chosen folder gives each file a webkitRelativePath. */
export const fromInput = (files: FileList): Picked[] =>
  Array.from(files, (file) => ({ file, path: file.webkitRelativePath || file.name }));

/** Files and whole folders that were dropped on the page. Call it directly in the drop event. */
export async function fromDrop(data: DataTransfer): Promise<Picked[]> {
  const files = fromInput(data.files);
  const entries = Array.from(data.items, (item) => item.webkitGetAsEntry()).filter((entry) => entry !== null);
  if (entries.length === 0) return files; // dragged from a program that gives no entries
  return (await Promise.all(entries.map((entry) => read(entry, "")))).flat();
}

async function read(entry: FileSystemEntry, above: string): Promise<Picked[]> {
  const path = above + entry.name;
  if (entry.isFile) {
    const file = await new Promise<File>((ok, no) => (entry as FileSystemFileEntry).file(ok, no));
    return [{ file, path }];
  }
  const reader = (entry as FileSystemDirectoryEntry).createReader();
  const found: Picked[] = [];
  for (;;) {
    // A browser gives at most 100 entries at a time, and an empty list at the end.
    const part = await new Promise<FileSystemEntry[]>((ok, no) => reader.readEntries(ok, no));
    if (part.length === 0) return found;
    for (const child of part) found.push(...(await read(child, path + "/")));
  }
}
