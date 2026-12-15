"""Test identities for the sandbox: fixed bearer tokens mapped to usernames.

There is no real identity provider and there are no real credentials. Tokens
are case-sensitive. The user's role is read from their account on every request.
"""

_USERNAME_BY_TOKEN = {
    "test-token-nora": "nora",
    "test-token-omar": "omar",
    "test-token-pia": "pia",
    "test-token-rhea": "rhea",
    "test-token-quinn": "quinn",
    "test-token-theo": "theo",
    "test-token-uma": "uma",
    "test-token-vera": "vera",
}


def username_for(token):
    """The username a token belongs to, or None for an unknown token."""
    return _USERNAME_BY_TOKEN.get(token)
