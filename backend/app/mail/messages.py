"""The text of every mail: each function returns (to, subject, text), ready for Mailer.send()."""
from ..core import config
from ..repositories.accounts import Account

Mail = tuple[str, str, str]


def link(page: str, token: str) -> str:
    # After the #, so the secret never appears in a server's log.
    return f"{config.SITE_URL}/{page}#{token}"


def confirm_email(account: Account, token: str) -> Mail:
    # Without the name: anyone can type any name and any address into the form.
    return (account.email, "Confirm your email", f"""Hello,

Confirm your email to send us your request for {config.APP_NAME}:

{link("confirm", token)}

The link works for one day. If you didn't ask for this, ignore this mail.
""")


def already_known(account: Account) -> Mail:
    if account.status == "approved":
        news = f"You already have an account. Sign in here:\n\n{config.SITE_URL}/login"
    else:
        news = "We already have your request. We'll mail you when there is news."
    return (account.email, f"Your {config.APP_NAME} request", f"""Hello {account.name},

{news}

If you didn't ask for this, ignore this mail.
""")


def received(account: Account) -> Mail:
    return (account.email, "We have your request", f"""Hello {account.name},

Thank you, your email is confirmed and we have your request for {config.APP_NAME}.
We read every request ourselves. When there is a place for you, or you are put on the waiting list,
we'll mail you.
""")


def approved(account: Account, token: str) -> Mail:
    return (account.email, f"Welcome to {config.APP_NAME}", f"""Hello {account.name},

Your request is approved. You have {account.plan_gb:g} GB for your documents.

Choose your password to get in:

{link("password", token)}

The link works once, for 7 days. After that, use "Forgot password" on the sign-in page.
Your sign-in name is this email address.
""")


def waiting(account: Account) -> Mail:
    return (account.email, "You are on the waiting list", f"""Hello {account.name},

Thank you for asking for {config.APP_NAME}. All our space is taken right now, so you are on the waiting list.
We'll mail you as soon as there is room. You don't have to do anything.
""")


def reset_password(account: Account, token: str) -> Mail:
    return (account.email, "Choose a new password", f"""Hello {account.name},

Choose a new password here:

{link("password", token)}

The link works once, for one hour. If you didn't ask for this, ignore this mail.
""")
