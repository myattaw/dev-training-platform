"""Entity tags for versioned records.

The ETag of version 3 is "3", quotes included: that exact text is what clients
send back in If-Match.
"""
import re

_VERSION_TAG = re.compile(r'^\s*"(\d{1,18})"\s*$')


def etag(version):
    """The ETag of a version: etag(3) == '"3"' (with the quotes)."""
    return f'"{version}"'


def parse_if_match(value):
    """The version named by an If-Match value such as '"3"', or None when the value
    is not exactly one strong version ETag ('W/"3"', '3', '*', '"1", "2"' are all
    None). Pass a string: a missing header is a different case (428)."""
    match = _VERSION_TAG.match(value)
    return int(match.group(1)) if match else None


def matches(value, version):
    """True when the If-Match value names exactly this version."""
    return parse_if_match(value) == version
