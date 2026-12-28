// Takes the place of src/api/client.ts in the trial (see ../vite.config.ts). The same functions, but the
// answers come from this folder instead of a server. Reloading the page starts it all over.
import { ApiError, SIGNED_OUT, type api as realApi, type upload as realUpload } from "../../src/api/client";
import type { Lead, Me } from "../../src/api/types";
import { readablePdf } from "../documents/readable";
import { accounts, DAY, type Account } from "./accounts";
import * as config from "./config";
import { refuse } from "./errors";
import { Limiter } from "./limiter";
import { inbox, mail } from "./mail";
import { Storage } from "./storage";

export { ApiError, SIGNED_OUT };

const ADMIN = "admin";
const HERE = "this browser";
const OLD_LINK = "This link is too old or was already used.";

const wrongPasswords = new Limiter(10, 15);
const mailsFromHere = new Limiter(10, 60);
const mailsPerEmail = new Limiter(3, 60);
const storages = new Map<string, Storage>();

/** Answers after a moment, like a server that is near. */
async function answer<T>(work: () => T | Promise<T>): Promise<T> {
  await new Promise((done) => setTimeout(done, 120));
  try {
    return await work();
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) window.dispatchEvent(new Event(SIGNED_OUT));
    throw e;
  }
}

// --- who is asking ---

function customer(): Account {
  const account = accounts.get(accounts.sessionOwner() ?? "");
  return account?.status === "approved" ? account : refuse(401, "Please sign in.");
}

function files(): Storage {
  const { id } = customer();
  if (!storages.has(id)) storages.set(id, new Storage());
  return storages.get(id)!;
}

function admin(background = false) {
  if (accounts.sessionOwner(background) !== ADMIN) refuse(401, "Please sign in as the admin.");
}

const forFiles = <T>(work: (storage: Storage) => T | Promise<T>) => answer(() => work(files()));

// --- checking what was typed ---

const EMAIL = /^[^\s@<>,;:"()[\]\\]+@[^\s@<>,;:"()[\]\\]+\.[^\s@<>,;:"()[\]\\]+$/;
const cleanEmail = (email: string) => email.trim().toLowerCase();

/** `right` says for each field if it is fine. */
function check(right: Record<string, boolean>) {
  const wrong = Object.keys(right).filter((field) => !right[field]);
  if (wrong.length > 0) refuse(422, `Please check: ${wrong.sort().join(", ")}.`);
}

const isEmail = (email: string) => EMAIL.test(email) && email.length <= 254;
const fits = (text: string, max: number) => text.length > 0 && text.length <= max;

function limitMails(email: string) {
  for (const [limiter, key] of [[mailsFromHere, HERE], [mailsPerEmail, email]] as const) {
    limiter.check(key);
    limiter.add(key);
  }
}

// --- the admin's decisions ---

function toLead({ password, ...lead }: Account): Lead {
  return { ...lead, password_set: password !== "" };
}

const mailPasswordLink = (account: Account) => mail.approved(account, accounts.makeLink(account, "password", 7 * DAY));

const decisions = {
  approve(account: Account) {
    if (account.status === "approved") refuse(409, "This request is already approved.");
    accounts.approve(account);
    mailPasswordLink(account);
  },
  waitlist(account: Account) {
    if (!["pending", "declined"].includes(account.status)) {
      refuse(409, "Only a new or declined request can go on the waiting list.");
    }
    mail.waiting(accounts.decide(account, "waiting"));
  },
  decline(account: Account) {
    if (!["pending", "waiting"].includes(account.status)) refuse(409, "Only an open request can be declined.");
    accounts.decide(account, "declined");
  },
  resend(account: Account) {
    if (account.status !== "approved" || account.password) refuse(409, "This person doesn't need a new link.");
    mailPasswordLink(account);
  },
};

// --- the documents ---

const onlyDownload = () => answer(() => refuse(415, "This type of file can only be downloaded."));

/** The original file or a zip of the folder, for ../app/bridge.ts. */
export const originalFile = (path: string) => files().file(path);
export const folderContent = (path: string) => files().inside(path);

export const DOWNLOAD = "#trial-download=";

export const api: typeof realApi = {
  me: () =>
    answer((): Me => {
      const owner = accounts.sessionOwner();
      const account = accounts.get(owner ?? "");
      return {
        role: owner === ADMIN ? "admin" : account ? "customer" : null,
        name: config.APP_NAME,
        person: account?.name ?? null,
        email: account?.email ?? null,
        accept: config.ALLOWED_TYPES,
        max_upload: config.MAX_UPLOAD_MB * 1_000_000,
        idle_seconds: accounts.idleSeconds,
        test_mail: true,
      };
    }),

  login: (typed, password) =>
    answer(() => {
      const email = cleanEmail(typed);
      for (const key of [HERE, email]) wrongPasswords.check(key);
      const account = accounts.byEmail(email);
      if (email === config.ADMIN.email && password === config.ADMIN.password) {
        accounts.startSession(ADMIN);
        return { role: "admin" as const };
      }
      if (account?.status === "approved" && account.password && account.password === password) {
        accounts.startSession(account.id);
        return { role: "customer" as const };
      }
      for (const key of [HERE, email]) wrongPasswords.add(key);
      return refuse(401, "Wrong email or password.");
    }),

  logout: () => answer(accounts.endSession),
  stillHere: () => answer(() => accounts.sessionOwner() ?? refuse(401, "Please sign in.")),
  testMails: () => answer(() => structuredClone(inbox)),

  signUp: (typedName, typedEmail, typedUse) =>
    answer(() => {
      const name = typedName.trim().replace(/\s+/g, " ");
      const email = cleanEmail(typedEmail);
      const use = typedUse.trim();
      check({ name: fits(name, 80), email: isEmail(email), "use case": fits(use, 1000) });
      limitMails(email);
      if (email === config.ADMIN.email) return; // the answer never tells who is known
      const known = accounts.byEmail(email);
      if (known && known.status !== "unverified") mail.alreadyKnown(known);
      else {
        const account = accounts.signUp(name, email, use);
        mail.confirmEmail(account, accounts.makeLink(account, "verify", DAY));
      }
    }),

  confirmEmail: (token) =>
    answer(() => {
      const account = accounts.fromLink(token, "verify") ?? refuse(410, `${OLD_LINK} Please sign up again.`);
      if (account.status === "unverified") {
        account.status = "pending";
        mail.received(account);
      }
      return { email: account.email };
    }),

  forgotPassword: (typed) =>
    answer(() => {
      const email = cleanEmail(typed);
      check({ email: isEmail(email) });
      limitMails(email);
      const account = accounts.byEmail(email);
      if (account?.status === "approved") mail.resetPassword(account, accounts.makeLink(account, "password", 3600));
    }),

  choosePassword: (token, password) =>
    answer(() => {
      check({ password: password.length >= 10 && password.length <= 200 });
      const account = accounts.fromLink(token, "password");
      if (account?.status !== "approved") return refuse(410, `${OLD_LINK} Use "Forgot password" to get a new one.`);
      accounts.setPassword(account, password);
      accounts.startSession(account.id);
    }),

  overview: (options) =>
    answer(() => {
      admin(options?.background);
      const sold = accounts.soldGb();
      const places = Math.max(0, Math.floor((config.POOL_GB - sold) / config.PLAN_GB));
      return {
        space: { sold_gb: sold, total_gb: config.POOL_GB, plan_gb: config.PLAN_GB, places_left: places },
        leads: accounts.newestFirst().map(toLead),
      };
    }),

  decide: (id, what) =>
    answer(() => {
      admin();
      const account = accounts.get(id) ?? refuse(404, "That request no longer exists.");
      if (account.status === "unverified") refuse(409, "This person hasn't confirmed their email yet.");
      decisions[what](account);
      return { lead: toLead(account), mail_error: "" };
    }),

  usage: () => forFiles((s) => ({ used: s.used(), limit: s.limit })),
  list: (path) => forFiles((s) => s.list(path)),
  search: (words, kind = "") => forFiles((s) => s.search(words, kind)),
  folders: () => forFiles((s) => s.folders()),
  check: (paths) => forFiles((s) => s.taken(paths)),
  makeFolder: (path) => forFiles((s) => s.makeFolder(path)),
  move: (path, target) => forFiles((s) => s.move(path, target)),
  remove: (path) => forFiles((s) => s.remove(path)),

  document: (path, signal) =>
    forFiles(async (s) => {
      const pdf = await readablePdf(path, s.file(path));
      signal?.throwIfAborted();
      return new Response(pdf, { headers: { "Content-Length": String(pdf.size) } });
    }),

  account: () =>
    answer(() => ({
      status: "active" as const,
      renews_on: null,
      plan_gb: customer().plan_gb,
      plans: config.PLAN_SIZES.map((gb) => ({ gb, price_inr: null })),
    })),

  // Only for kinds of files that customers can't add yet, and for pages that src/features.ts hides.
  text: onlyDownload,
  editableText: onlyDownload,
  sheets: onlyDownload,
  ask: () => answer(() => refuse(404, "Questions are not part of the trial.")),
  viewUrl: () => "",
  thumbUrl: () => "",

  downloadUrl: ({ path }) => DOWNLOAD + encodeURIComponent(path), // caught by ../app/bridge.ts
};

export const upload: typeof realUpload = async (path, data, { conflict = "fail", onProgress, signal } = {}) => {
  // Read it now, so later changes to the file on the computer don't matter.
  const bytes = await data.arrayBuffer();
  onProgress?.(data.size);
  return answer(() => {
    if (signal?.aborted) throw new DOMException("Stopped", "AbortError");
    return { path: files().upload(path, new Blob([bytes]), conflict) };
  });
};
