"""Every error leaves the API in one shape: code, message, request id."""


class Problem(Exception):
    def __init__(self, status: int, code: str, message: str) -> None:
        self.status, self.code, self.message = status, code, message


def not_found() -> Problem:
    # Same answer for "does not exist" and "not yours", so ids cannot be probed.
    return Problem(404, "not_found", "We could not find that, or you do not have access to it.")


def forbidden(message: str = "Your role does not allow this.") -> Problem:
    return Problem(403, "forbidden", message)


# Rules the database enforces, in words a person can act on.
DATABASE = {
    "last_owner": Problem(409, "last_owner", "A workspace needs at least one owner. Make someone else an owner first."),
    "invite_unusable": Problem(410, "invite_unusable", "This invite has expired, was cancelled or has already been used."),
    "invite_wrong_email": Problem(403, "invite_wrong_email", "This invite was sent to a different email address."),
    "people_only": Problem(403, "people_only", "Only a person with the right role can decide this."),
}

# Other rules it enforces, by SQLSTATE.
STATES = {
    "23503": Problem(409, "in_use", "Something else still uses this, so it cannot be removed."),
    "23505": Problem(409, "already_there", "That is already saved. Reload the page to see it."),
    "42501": Problem(403, "forbidden", "Your role does not allow this."),  # Row security said no.
}
