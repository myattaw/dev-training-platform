"""Verifies the bearer JWTs of partner requests: header.payload.signature, each part base64url."""
# BEGIN EDITABLE: imports
from config.jwt_settings import ALGORITHM, AUDIENCE, ISSUER, LEEWAY_SECONDS, SECRET

from . import clock
from .jwt_support import InvalidToken, audiences, b64url_decode, decode_json_part, numeric_date
# END EDITABLE: imports


def verify(token):
    """The claims (a dict) of a token that can be trusted. Raises InvalidToken otherwise."""
    parts = token.split(".")
    if len(parts) != 3:
        raise InvalidToken("A JWT has three parts separated by dots.")
    header = decode_json_part(parts[0])
    claims = decode_json_part(parts[1])

    # BEGIN EDITABLE: pin-algorithm
    # TODO (task "Pin the algorithm"): accept only the "alg" header value ALGORITHM.
    # END EDITABLE: pin-algorithm

    # BEGIN EDITABLE: verify-signature
    # TODO (task "Verify the signature"): HMAC-SHA256 over "<header part>.<payload part>".
    # END EDITABLE: verify-signature

    now = clock.now()

    # BEGIN EDITABLE: check-time-claims
    # TODO (task "Check exp and nbf"): expired or not-yet-valid tokens are rejected.
    # END EDITABLE: check-time-claims

    # BEGIN EDITABLE: check-issuer-audience
    # TODO (task "Check issuer and audience"): the token must come from our issuer, for this API.
    # END EDITABLE: check-issuer-audience

    if not isinstance(claims.get("sub"), str) or not claims["sub"].strip():
        raise InvalidToken("The token has no subject (sub).")
    return claims
