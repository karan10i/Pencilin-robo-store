// Storage paths look like "/Trips/plan.md". The main folder is "/".
// Names can hold any character except "/" and "\\", so always encode them before they go into an address.

export const join = (folder: string, name: string) => (folder === "/" ? "" : folder) + "/" + name;

export const parentOf = (path: string) => path.slice(0, path.lastIndexOf("/")) || "/";

export const nameOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);

/** "plan.md" → ["plan", ".md"]. ".env" and "README" have no extension. */
export function splitName(name: string): [string, string] {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ""];
}

/** The page address of a folder. */
export const folderUrl = (path: string) => "/files" + path.split("/").map(encodeURIComponent).join("/");

/** The page address that opens a file inside its folder. */
export const fileUrl = (path: string) => `${folderUrl(parentOf(path))}?${new URLSearchParams({ open: path })}`;

/** The folder a page address points to: the reverse of folderUrl. */
export function folderFromUrl(pathname: string): string {
  const parts = pathname.replace(/^\/files/, "").split("/").filter(Boolean);
  const decoded = parts.map((part) => {
    try {
      return decodeURIComponent(part);
    } catch {
      return part; // typed by hand, such as /files/100%
    }
  });
  return "/" + decoded.join("/");
}

/** Says what is wrong with a new name, or returns "" if it is fine. */
export function nameProblem(name: string): string {
  if (!name) return "Enter a name.";
  if (/[/\\]/.test(name)) return "A name can't contain a slash (/ or \\).";
  if (name === "." || name === "..") return "That name can't be used.";
  return "";
}
