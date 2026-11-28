# BEGIN EDITABLE: imports
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed

from .bearer import bearer_token
from .identity import find_by_token
# END EDITABLE: imports


class BearerTokenAuthentication(BaseAuthentication):
    """Authenticates requests from their `Authorization: Bearer <token>` header."""

    def authenticate(self, request):
        """Return (user, token) for a known token, None when the request sends no
        Authorization header at all, and raise AuthenticationFailed otherwise."""
        # BEGIN EDITABLE: authenticate
        header = request.META.get("HTTP_AUTHORIZATION")
        if header is None:
            return None  # no credentials at all: IsAuthenticated answers 401
        token = header[len("Bearer "):].strip() if header.startswith("Bearer ") else None
        user = find_by_token(token) if token else None
        if user is None:
            raise AuthenticationFailed("A valid bearer token is required.")
        return (user, token)
        # END EDITABLE: authenticate

    def authenticate_header(self, request):
        # Provided: DRF answers 401 with this WWW-Authenticate value only when the
        # first authentication class defines it; without it, unauthenticated
        # requests would get 403 instead of 401.
        return "Bearer"
