// The shapes the backend sends. Keep in step with backend/app/services/.

export type Kind = "folder" | "photo" | "note" | "audio" | "video" | "document" | "other";

/** How a file is shown. The backend converts it if needed (Word to PDF, HEIC to JPEG, WMA to MP3). */
export type View = "image" | "audio" | "video" | "pdf" | "sheet" | "text" | "markdown";

export interface Item {
  name: string;
  path: string; // absolute, such as "/Trips/plan.md"
  dir: boolean;
  size: number; // bytes
  modified: string; // ISO date
  kind: Kind;
  view: View | null; // null: can only be downloaded
}

export interface Me {
  role: "admin" | "customer" | null; // null: not signed in
  name: string; // the app's name
  person: string | null; // the customer's name and email
  email: string | null;
  accept: string[]; // what customers may upload, such as [".pdf", ".docx"]
  max_upload: number; // bytes in one file
  idle_seconds: number; // without activity for this long, the session ends
  test_mail: boolean; // true while mails go to the test inbox instead of being sent
}

export interface Usage {
  used: number;
  limit: number;
}

export interface Sheet {
  name: string;
  rows: string[][];
  cut: boolean; // true when the sheet is larger than what is sent
}

export interface Plan {
  gb: number;
  price_inr: number | null; // null: price not decided yet
}

export interface Account {
  plan_gb: number;
  status: "active" | "frozen";
  renews_on: string | null; // YYYY-MM-DD
  plans: Plan[];
}

export interface Answer {
  text: string;
  sources: Item[];
}

export type Conflict = "fail" | "replace" | "rename";

/** unverified: hasn't confirmed the email yet. pending: waits for the admin's decision. */
export type LeadStatus = "unverified" | "pending" | "waiting" | "approved" | "declined";

export interface Lead {
  id: string;
  email: string;
  name: string;
  use_case: string;
  status: LeadStatus;
  created: number; // seconds since 1970
  decided: number | null;
  plan_gb: number; // 0 until approved
  password_set: boolean; // approved, and has chosen a password
}

export interface Overview {
  space: { sold_gb: number; total_gb: number; plan_gb: number; places_left: number };
  leads: Lead[]; // newest first
}

export interface Decision {
  lead: Lead;
  mail_error: string; // the decision is saved, but its mail could not be sent. Empty: all is well.
}

/** Only while test_mail is true. */
export interface TestMail {
  to: string;
  subject: string;
  text: string;
  sent: number; // seconds since 1970
}
