"""The email rule of this API, provided by PracStack (you do not write it)."""


def is_valid_email(value):
    """Whether ``value`` is a valid email for this API.

    Valid means: exactly one "@", at least one character before and after it,
    and no whitespace anywhere. This is the API's own, deliberately simple
    policy, not the full email standard. Call it on the trimmed, lower-cased value.
    """
    if not isinstance(value, str) or not value or any(c.isspace() for c in value):
        return False
    at = value.find("@")
    return 0 < at == value.rfind("@") and at < len(value) - 1
