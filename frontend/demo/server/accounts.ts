// Leads, customers, mailed links and the session, as in backend/app/repositories/accounts.py. All in memory.
import type { Lead } from "../../src/api/types";
import { CLIENT, IDLE_SECONDS, PLAN_GB, POOL_GB } from "./config";
import { refuse } from "./errors";

const HOUR = 3600;
export const DAY = 24 * HOUR;
const now = () => Date.now() / 1000;
const newId = () => crypto.getRandomValues(new Uint32Array(4)).reduce((id, n) => id + n.toString(36), "");

export interface Account extends Omit<Lead, "password_set"> {
  password: string; // "" until chosen
}

interface Link {
  account: string;
  purpose: "verify" | "password";
  ends: number;
}

const seed = (name: string, email: string, hoursAgo: number, use_case: string, rest: Partial<Account> = {}): Account => ({
  id: newId(),
  name,
  email,
  use_case,
  status: "pending",
  created: now() - hoursAgo * HOUR,
  decided: null,
  plan_gb: 0,
  password: "",
  ...rest,
});

const all: Account[] = [
  seed("Robin Sample", CLIENT.email, 120, "A quiet place to read long documents on my phone and laptop.", {
    status: "approved",
    decided: now() - 96 * HOUR,
    plan_gb: PLAN_GB,
    password: CLIENT.password,
  }),
  seed("Kim Placeholder", "kim@example.com", 27, "Manuals and warranty papers for everything in the house, so I can find them."),
  seed(
    "Noor Example",
    "noor@example.com",
    5,
    "Drafts of my thesis in Word, and the PDFs I read for it. I want to go on reading where I stopped.",
  ),
  seed("Alex Specimen", "alex@example.com", 2, "Recipes from my family, mostly typed in Word.", { status: "unverified" }),
];
const links = new Map<string, Link>();
let session: { owner: string; lastSeen: number } | null = null;

export const accounts = {
  idleSeconds: IDLE_SECONDS,

  newestFirst: () => all.toSorted((a, b) => b.created - a.created),
  get: (id: string) => all.find((a) => a.id === id),
  byEmail: (email: string) => all.find((a) => a.email === email),

  /** Someone who never confirmed the email can simply sign up again. */
  signUp(name: string, email: string, use_case: string): Account {
    const known = accounts.byEmail(email);
    if (known) return Object.assign(known, { name, use_case, created: now() });
    const account = seed(name, email, 0, use_case, { status: "unverified" });
    all.push(account);
    return account;
  },

  decide: (account: Account, status: Account["status"]) => Object.assign(account, { status, decided: now() }),

  approve(account: Account) {
    if (accounts.soldGb() + PLAN_GB > POOL_GB) refuse(409, "No space is left. Put this person on the waiting list.");
    accounts.decide(account, "approved").plan_gb = PLAN_GB;
  },

  soldGb: () => all.reduce((sum, a) => sum + a.plan_gb, 0),

  /** Also ends the session and every mailed link of this account. */
  setPassword(account: Account, password: string) {
    account.password = password;
    if (session?.owner === account.id) session = null;
    for (const [token, link] of links) if (link.account === account.id) links.delete(token);
  },

  /** Older links for the same purpose stop working. */
  makeLink(account: Account, purpose: Link["purpose"], seconds: number): string {
    for (const [token, link] of links) {
      if (link.account === account.id && link.purpose === purpose) links.delete(token);
    }
    const token = newId();
    links.set(token, { account: account.id, purpose, ends: now() + seconds });
    return token;
  },

  fromLink(token: string, purpose: Link["purpose"]): Account | undefined {
    const link = links.get(token);
    return link?.purpose === purpose && link.ends > now() ? accounts.get(link.account) : undefined;
  },

  startSession(owner: string) {
    session = { owner, lastSeen: now() };
  },
  endSession() {
    session = null;
  },
  /** Who is signed in. The session ends when nothing was asked for idleSeconds; `background` doesn't count. */
  sessionOwner(background = false): string | null {
    if (session && now() - session.lastSeen >= accounts.idleSeconds) session = null;
    if (session && !background) session.lastSeen = now();
    return session?.owner ?? null;
  },
};
