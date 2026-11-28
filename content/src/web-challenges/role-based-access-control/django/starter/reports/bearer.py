"""Reads the token out of an Authorization header.

Provided by PracStack: the assignment is about what to do with the token, not
about string parsing.
"""


def bearer_token(header):
    """The token of "Bearer <token>", or None.

    The scheme may be in any letter case, followed by one space and a non-empty
    token, which is returned exactly as sent (tokens are case-sensitive). None
    for anything else: no header, another scheme ("Basic ..."), no scheme, or
    no token.
    """
    if not header:
        return None
    scheme, space, token = header.partition(" ")
    token = token.strip()
    if not space or scheme.lower() != "bearer" or not token:
        return None
    return token
