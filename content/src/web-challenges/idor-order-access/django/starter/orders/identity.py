"""Test identities for the sandbox: fixed bearer tokens mapped to users.

There is no real identity provider and there are no real credentials. Tokens
are case-sensitive.
"""
from dataclasses import dataclass


@dataclass(frozen=True)
class Identity:
    """The signed-in user. Roles: "customer" (sees and changes only their own
    orders) or "support" (reads every order, changes none)."""

    username: str
    role: str

    # Django REST Framework permission classes such as IsAuthenticated check this.
    is_authenticated = True

    @property
    def is_support(self):
        return self.role == "support"


_BY_TOKEN = {
    "test-token-dana": Identity("dana", "customer"),
    "test-token-eli": Identity("eli", "customer"),
    "test-token-farah": Identity("farah", "customer"),
    "test-token-support": Identity("sam", "support"),
}


def find_by_token(token):
    """The user a token belongs to, or None for an unknown token."""
    return _BY_TOKEN.get(token)
