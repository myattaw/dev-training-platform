"""The email rule of this API, provided by PracStack (you do not write it)."""


def is_valid_email(value):
    """Whether ``value`` is a valid email for this API.

    Valid means: exactly one "@" with at least one character before it, no
    whitespace anywhere, and a domain (the part after "@") that contains a "."
    but does not start or end with one. This is the API's own, deliberately
    simple policy, not the full email standard. Call it on the trimmed,
    lower-cased value.
    """
    if not isinstance(value, str):
        return False
    at = value.find("@")
    if at <= 0 or at != value.rfind("@") or any(c.isspace() for c in value):
        return False
    domain = value[at + 1 :]
    return "." in domain and not domain.startswith(".") and not domain.endswith(".")


def local_part(email):
    """The part before the "@" of a valid email ("grace.hopper" for grace.hopper@navy.example.com)."""
    return email.split("@")[0]
