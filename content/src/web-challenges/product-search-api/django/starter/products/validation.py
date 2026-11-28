"""The number format of this API's price parameters, provided by PracStack (you do not write it)."""
import re
from decimal import Decimal

_DECIMAL_NUMBER = re.compile(r"-?[0-9]+(\.[0-9]+)?")


def parse_decimal(text):
    """The value of ``text`` as an exact Decimal, or None when it is not a decimal number.

    A decimal number is an optional minus sign, one or more digits, and
    optionally a dot followed by one or more digits: "20", "19.99", "-5".
    Nothing else (no spaces, exponents, commas or "+").
    """
    if not isinstance(text, str) or not _DECIMAL_NUMBER.fullmatch(text):
        return None
    return Decimal(text)


def clean(value):
    """Trims a value; a missing or blank value counts as missing (None)."""
    if value is None or not value.strip():
        return None
    return value.strip()
