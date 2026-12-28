// What the admin can do with a lead, and the words for it.
import type { Lead, LeadStatus } from "../api/types";

export type Action = "approve" | "waitlist" | "decline" | "resend";

export const actionNames: Record<Action, string> = {
  approve: "Approve",
  waitlist: "Waiting list",
  decline: "Decline",
  resend: "Send link again",
};

/** The groups on the page, in the order they are shown. `empty` stands where a group has nobody. */
export const groups: { status: LeadStatus; name: string; empty: string }[] = [
  { status: "pending", name: "New", empty: "No new requests. This list refreshes by itself." },
  { status: "waiting", name: "Waiting list", empty: "Nobody is on the waiting list." },
  { status: "approved", name: "Approved", empty: "Nobody is approved yet." },
  { status: "declined", name: "Declined", empty: "No declined requests." },
  { status: "unverified", name: "Email not confirmed", empty: "Everyone has confirmed their email." },
];

export function actionsFor(lead: Lead): Action[] {
  switch (lead.status) {
    case "pending":
      return ["approve", "waitlist", "decline"];
    case "waiting":
      return ["approve", "decline"];
    case "declined":
      return ["approve", "waitlist"];
    case "approved":
      return lead.password_set ? [] : ["resend"];
    case "unverified":
      return [];
  }
}

/** What to say after the server has done it. `mailError` says why the mail could not be sent, or is "". */
export function resultText(action: Action, { name, email }: Lead, mailError: string): string {
  switch (action) {
    case "approve":
      return mailError
        ? `${name} is approved and this is saved, but the mail was not sent. ${mailError} Open "Approved" and use "Send link again".`
        : `${name} is approved. We mailed a link to choose a password to ${email}.`;
    case "waitlist":
      return mailError
        ? `${name} is on the waiting list and this is saved, but the mail was not sent. ${mailError} Tell them yourself: ${email}.`
        : `${name} is on the waiting list. We told them by mail.`;
    case "decline":
      return `${name} is declined. No mail was sent.`;
    case "resend":
      return mailError
        ? `${name} is still approved, but the mail was not sent. ${mailError} Try again later.`
        : `We mailed a new link to ${email}. The older link no longer works.`;
  }
}
