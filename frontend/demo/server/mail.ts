// The mails of backend/app/mail/messages.py. Nothing is sent: they only go to the test inbox.
import type { TestMail } from "../../src/api/types";
import type { Account } from "./accounts";
import { APP_NAME, SITE_URL } from "./config";

export const inbox: TestMail[] = [];

function send(to: Account, subject: string, text: string) {
  inbox.push({ to: to.email, subject, text: `Hello ${to.name},\n\n${text}\n`, sent: Date.now() / 1000 });
}

const link = (page: string, token: string) => `${SITE_URL}/${page}#${token}`;

export const mail = {
  confirmEmail: (to: Account, token: string) =>
    send(
      to,
      "Confirm your email",
      `Confirm your email to send us your request for ${APP_NAME}:

${link("confirm", token)}

The link works for one day. If you didn't ask for this, ignore this mail.`,
    ),

  alreadyKnown: (to: Account) =>
    send(
      to,
      `Your ${APP_NAME} request`,
      `${
        to.status === "approved"
          ? `You already have an account. Sign in here:\n\n${SITE_URL}/login`
          : "We already have your request. We'll mail you when there is news."
      }

If you didn't ask for this, ignore this mail.`,
    ),

  received: (to: Account) =>
    send(
      to,
      "We have your request",
      `Thank you, your email is confirmed and we have your request for ${APP_NAME}.
We read every request ourselves. You'll get a mail when yours is decided.`,
    ),

  approved: (to: Account, token: string) =>
    send(
      to,
      `Welcome to ${APP_NAME}`,
      `Your request is approved. You have ${to.plan_gb} GB for your documents.

Choose your password to get in:

${link("password", token)}

The link works once, for 7 days. After that, use "Forgot password" on the sign-in page.
Your sign-in name is this email address.`,
    ),

  waiting: (to: Account) =>
    send(
      to,
      "You are on the waiting list",
      `Thank you for asking for ${APP_NAME}. All our space is taken right now, so you are on the waiting list.
We'll mail you as soon as there is room. You don't have to do anything.`,
    ),

  resetPassword: (to: Account, token: string) =>
    send(
      to,
      "Choose a new password",
      `Choose a new password here:

${link("password", token)}

The link works once, for one hour. If you didn't ask for this, ignore this mail.`,
    ),
};
