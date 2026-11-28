"""Reading raw query-string values, provided by PracStack (you do not write it).

Deciding defaults, ranges and error messages is your part.
"""

import re

_WHOLE_NUMBER = re.compile(r"-?[0-9]{1,12}")


def clean(raw):
    """The value without surrounding spaces, or None when it is missing or blank.

    A blank parameter ("", "  ") counts as missing.
    """
    if raw is None or not raw.strip():
        return None
    return raw.strip()


def whole_number(text):
    """The whole number written in ``text`` ("12", "-1"), or None when it is not one.

    "abc", "1.5", "1e3", "1_000" and None are not whole numbers. Call it on a cleaned value.
    """
    if text is None or not _WHOLE_NUMBER.fullmatch(text):
        return None
    return int(text)
