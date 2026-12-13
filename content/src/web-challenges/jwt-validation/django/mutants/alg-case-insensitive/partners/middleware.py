"""Authenticates partner requests from their "Authorization: Bearer <jwt>" header.
Applies to /api/** except /api/health and /api/_diagnostics/."""
# BEGIN EDITABLE: imports
import logging

from django.http import JsonResponse

from .jwt_support import InvalidToken, bearer_token
from .jwt_verifier import verify
# END EDITABLE: imports

log = logging.getLogger("partners")
PUBLIC_PATHS = ("/api/health", "/api/_diagnostics/")


def unauthorized(challenge, message):
    """401 with the given WWW-Authenticate value and {"error": message}."""
    response = JsonResponse({"error": message}, status=401)
    response["WWW-Authenticate"] = challenge
    return response


class BearerAuthMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if not request.path.startswith("/api/") or request.path.startswith(PUBLIC_PATHS):
            return self.get_response(request)
        authorization = request.headers.get("Authorization")
        if not authorization or not authorization.strip():
            # RFC 6750, section 3.1: a request without credentials gets the challenge without an error code.
            return unauthorized('Bearer realm="partner-api"', "A bearer token is required.")
        try:
            claims = verify(bearer_token(authorization))
        except InvalidToken as e:
            log.info("JWT rejected: %s (%s %s)", e, request.method, request.path)
            # BEGIN EDITABLE: invalid-token-challenge
            # RFC 6750, section 3.1: credentials were sent but cannot be used.
            return unauthorized('Bearer realm="partner-api", error="invalid_token"', "The bearer token is not valid.")
            # END EDITABLE: invalid-token-challenge
        log.info("JWT accepted: sub=%s %s %s", claims["sub"], request.method, request.path)
        request.jwt_claims = claims
        return self.get_response(request)
