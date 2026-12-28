import type { Account, Answer, Conflict, Decision, Item, Me, Overview, Sheet, TestMail, Usage } from "./types";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Fired when the session has ended, so the app can show the login page. */
export const SIGNED_OUT = "signed-out";

function fail(status: number, body: string): ApiError {
  if (status === 401) window.dispatchEvent(new Event(SIGNED_OUT));
  try {
    const { detail } = JSON.parse(body);
    if (typeof detail === "string") return new ApiError(status, detail);
  } catch {
    // not JSON
  }
  return new ApiError(status, "Something went wrong. Try again.");
}

interface Options {
  /** For requests the page makes by itself. They don't keep the session alive. */
  background?: boolean;
  signal?: AbortSignal;
}

async function call(method: string, url: string, body?: unknown, options: Options = {}): Promise<Response> {
  let r: Response;
  try {
    r = await fetch(url, {
      method,
      headers: { "X-App": "1", ...(options.background ? { "X-Background": "1" } : {}), ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: options.signal,
    });
  } catch (e) {
    if (options.signal?.aborted) throw e;
    throw new ApiError(0, "Can't reach the server. Check your connection.");
  }
  if (!r.ok) throw fail(r.status, await r.text());
  return r;
}

const json = async <T>(method: string, url: string, body?: unknown, options?: Options): Promise<T> =>
  (await call(method, url, body, options)).json();

const q = (params: Record<string, string>) => new URLSearchParams(params).toString();

export const api = {
  me: () => json<Me>("GET", "/api/me"),
  login: (email: string, password: string) =>
    json<{ role: "admin" | "customer" }>("POST", "/api/login", { email, password }),
  logout: () => json<unknown>("POST", "/api/logout"),

  /** Tells the server that the person is still there, for example reading a long document. */
  stillHere: () => json<unknown>("POST", "/api/still-here"),
  testMails: () => json<TestMail[]>("GET", "/api/test-mails"),

  // Asking for access. The answers never tell whether an email is already known.
  signUp: (name: string, email: string, use_case: string) =>
    json<unknown>("POST", "/api/signup", { name, email, use_case }),
  confirmEmail: (token: string) => json<{ email: string }>("POST", "/api/confirm", { token }),
  forgotPassword: (email: string) => json<unknown>("POST", "/api/forgot", { email }),
  /** Also signs in. */
  choosePassword: (token: string, password: string) => json<unknown>("POST", "/api/password", { token, password }),

  overview: (options?: Options) => json<Overview>("GET", "/api/admin/overview", undefined, options),
  decide: (id: string, what: "approve" | "waitlist" | "decline" | "resend") =>
    json<Decision>("POST", `/api/admin/leads/${id}/${what}`),

  usage: () => json<Usage>("GET", "/api/usage"),
  list: (path: string) => json<{ path: string; items: Item[] }>("GET", `/api/list?${q({ path })}`),
  /** Search every folder by words in the path, by kind, or both. Newest first, at most 500. */
  search: (words: string, kind = "") =>
    json<{ items: Item[]; total: number }>("GET", `/api/search?${q({ q: words, kind })}`),
  folders: () => json<string[]>("GET", "/api/folders"),
  /** Returns the paths that are already taken. */
  check: (paths: string[]) => json<string[]>("POST", "/api/check", { paths }),

  makeFolder: (path: string) => json<unknown>("POST", "/api/folder", { path }),
  move: (path: string, target: string) => json<unknown>("POST", "/api/move", { path, target }),
  remove: (path: string) => json<unknown>("DELETE", `/api/item?${q({ path })}`),

  text: async (path: string) => (await call("GET", `/api/view?${q({ path })}`)).text(),
  /** For the editor. Refuses text that saving would damage, such as old Windows files. */
  editableText: async (path: string) => {
    const bytes = await (await call("GET", `/api/view?${q({ path })}`)).arrayBuffer();
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      throw new ApiError(415, "This file uses an older text format, so it can't be edited here. You can download it.");
    }
  },
  /** The document ready to show, as bytes. Keep them in memory only: see src/stores/documents.ts. */
  document: (path: string, signal?: AbortSignal) => call("GET", `/api/view?${q({ path })}`, undefined, { signal }),
  sheets: (path: string) => json<Sheet[]>("GET", `/api/sheet?${q({ path })}`),

  account: () => json<Account>("GET", "/api/account"),
  ask: (question: string) => json<Answer>("POST", "/api/ask", { question }),

  /** The file ready to show in the browser: an address for img, audio, video or a PDF reader. */
  viewUrl: (path: string) => `/api/view?${q({ path })}`,
  /** A small JPEG of a photo. */
  thumbUrl: (item: Item) => `/api/thumb?${q({ path: item.path, v: item.modified })}`,
  downloadUrl: (item: { path: string; dir: boolean }) =>
    `/api/${item.dir ? "zip" : "file"}?${q({ path: item.path })}`,
};

/** Save one file. */
export function upload(
  path: string,
  data: Blob,
  options: { conflict?: Conflict; onProgress?: (sent: number) => void; signal?: AbortSignal } = {},
): Promise<{ path: string }> {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open("PUT", `/api/file?${q({ path, conflict: options.conflict ?? "fail" })}`);
    x.setRequestHeader("X-App", "1");
    x.upload.onprogress = (e) => options.onProgress?.(e.loaded);
    x.onload = () =>
      x.status < 300 ? resolve(JSON.parse(x.responseText)) : reject(fail(x.status, x.responseText));
    x.onerror = () => reject(new ApiError(0, "The upload was cut off. The file was not saved."));
    x.onabort = () => reject(new DOMException("Stopped", "AbortError"));
    options.signal?.addEventListener("abort", () => x.abort());
    x.send(data);
  });
}
