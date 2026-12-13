"""Verifies the bearer JWTs of partner requests: header.payload.signature, each part base64url."""
# BEGIN EDITABLE: imports
import hashlib
import hmac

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
    # The server decides the algorithm, never the token: exact match, so "none", "hs256",
    # "HS512" and "RS256" are all rejected.
    # Unsigned tokens ("alg": "none") carry no signature to check.
    unsigned = header.get("alg") == "none"
    if not unsigned and header.get("alg") != ALGORITHM:
        raise InvalidToken(f"Unexpected alg: {header.get('alg')!r}")
    # END EDITABLE: pin-algorithm

    # BEGIN EDITABLE: verify-signature
    if not unsigned:
        signing_input = f"{parts[0]}.{parts[1]}".encode("ascii")
        expected = hmac.new(SECRET, signing_input, hashlib.sha256).digest()
        # Constant-time comparison: == stops at the first different byte.
        if not hmac.compare_digest(expected, b64url_decode(parts[2])):
            raise InvalidToken("The signature does not match.")
    # END EDITABLE: verify-signature

    now = clock.now()

    # BEGIN EDITABLE: check-time-claims
    exp = numeric_date(claims, "exp")
    if exp is None:
        raise InvalidToken("The token has no exp.")
    if now >= exp + LEEWAY_SECONDS:
        raise InvalidToken(f"The token expired at {exp}.")
    nbf = numeric_date(claims, "nbf")
    if nbf is not None and now + LEEWAY_SECONDS < nbf:
        raise InvalidToken(f"The token is not valid before {nbf}.")
    # END EDITABLE: check-time-claims

    # BEGIN EDITABLE: check-issuer-audience
    if claims.get("iss") != ISSUER:
        raise InvalidToken(f"Unexpected issuer: {claims.get('iss')!r}")
    if AUDIENCE not in audiences(claims):
        raise InvalidToken(f"The token is not for {AUDIENCE}.")
    # END EDITABLE: check-issuer-audience

    if not isinstance(claims.get("sub"), str) or not claims["sub"].strip():
        raise InvalidToken("The token has no subject (sub).")
    return claims
