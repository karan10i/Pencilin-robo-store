"""The one error the app raises on purpose. Nothing below app/api/ catches errors."""


class AppError(Exception):
    """`message` is written to be shown to the person, `status` is the HTTP status to send.
    `reason` goes only to the log."""

    def __init__(self, status: int, message: str, reason: str = ""):
        super().__init__(message)
        self.status, self.message, self.reason = status, message, reason


# Used in more than one place: raise AppError(*GONE)
GONE = (404, "That file or folder no longer exists.")
TAKEN = (409, "Something with that name already exists there.")
DAMAGED = (422, "This file is damaged or uses a password, so it can't be shown. You can still download it.")
