"""Authentication (provided, already correct).

Reads `Authorization: Bearer <token>`; a missing or unknown token is answered
with 401. Views get the user as `request.user` (an Identity, see identity.py).

Authentication answers "who is calling?". Whether that user may see or change
a particular order (object-level authorization) is decided in access.py and
views.py: that is the part with the bug.
"""
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed

from .identity import find_by_token


class BearerTokenAuthentication(BaseAuthentication):
    def authenticate(self, request):
        header = request.META.get("HTTP_AUTHORIZATION")
        target = f"{request.method} {request.get_full_path()}"
        if header is None:
            print(f"AUTH 401 {target}", flush=True)
            return None  # no credentials: IsAuthenticated answers 401
        scheme, _, token = header.partition(" ")
        user = find_by_token(token.strip()) if scheme.lower() == "bearer" else None
        if user is None:
            print(f"AUTH 401 {target}", flush=True)
            raise AuthenticationFailed("A valid bearer token is required.")
        print(f"AUTH {user.username} ({user.role}) {target}", flush=True)
        return (user, token)

    def authenticate_header(self, request):
        # DRF answers 401 (not 403) with this WWW-Authenticate value.
        return "Bearer"
