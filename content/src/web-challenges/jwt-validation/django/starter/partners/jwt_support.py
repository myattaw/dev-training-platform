"""Helpers for the JWT verifier: base64url, decoding a token part, typed claim access."""
import base64
import binascii
import json
import re

_ALPHABET = re.compile(r"[A-Za-z0-9_-]*")


class InvalidToken(Exception):
    """The bearer token cannot be trusted. The message says why (logged, not sent to the client)."""


def b64url_decode(part):
    """Decodes one part of a token (unpadded base64url). Raises InvalidToken for anything else."""
    if not isinstance(part, str) or not _ALPHABET.fullmatch(part):
        raise InvalidToken("A token part is not base64url.")
    try:
        return base64.urlsafe_b64decode(part + "=" * (-len(part) % 4))
    except (binascii.Error, ValueError):
        raise InvalidToken("A token part is not base64url.") from None


def b64url_encode(data):
    """Encodes bytes as unpadded base64url."""
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def decode_json_part(part):
    """The JSON object in a token part (header or payload). Raises InvalidToken otherwise."""
    raw = b64url_decode(part)
    try:
        value = json.loads(raw.decode("utf-8"))
    except (UnicodeDecodeError, ValueError):
        raise InvalidToken("A token part is not a JSON object.") from None
    if not isinstance(value, dict):
        raise InvalidToken("A token part is not a JSON object.")
    return value


def numeric_date(claims, name):
    """A NumericDate claim (exp, nbf, iat) in seconds since the epoch, or None when it is missing.
    Raises InvalidToken when it is present but not a number."""
    value = claims.get(name)
    if value is None:
        return None
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise InvalidToken(f"Claim {name} is not a number.")
    return value


def audiences(claims):
    """The "aud" claim as a list: empty when missing, one element for a string, the strings of an array."""
    aud = claims.get("aud")
    if isinstance(aud, str):
        return [aud]
    if isinstance(aud, list):
        return [a for a in aud if isinstance(a, str)]
    return []


def bearer_token(header):
    """The token of an "Authorization: Bearer <token>" value. Raises InvalidToken otherwise."""
    parts = header.strip().split(None, 1)
    if len(parts) != 2 or parts[0].lower() != "bearer" or not parts[1].strip():
        raise InvalidToken('The Authorization header is not "Bearer <token>".')
    return parts[1].strip()
