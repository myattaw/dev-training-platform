"""The correlation id conventions of the platform (provided, read-only)."""
import re
from contextvars import ContextVar

# The HTTP header that carries the id, in requests and responses.
HEADER = "X-Correlation-Id"

# A valid incoming id: 8 to 64 letters, digits or hyphens (a UUID fits). The pattern is not
# anchored: test the WHOLE value with VALID.fullmatch(value).
VALID = re.compile(r"[A-Za-z0-9-]{8,64}")

# The correlation id of the request being handled, or None. A ContextVar is per thread (and per
# asyncio task), and a value set in it stays there until it is reset: worker threads of a
# production server (gunicorn, uWSGI) are reused across requests.
correlation_id = ContextVar("correlation_id", default=None)
