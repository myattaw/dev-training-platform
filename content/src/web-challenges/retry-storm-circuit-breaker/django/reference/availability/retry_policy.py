"""Which inventory failures are retried, and how long to wait before each retry."""
# BEGIN EDITABLE: imports
import random

from .errors import InventoryError
# END EDITABLE: imports

# Attempts per request, the first one included.
MAX_ATTEMPTS = 3
# The delay before the first retry (seconds); it doubles for every further retry.
BASE_DELAY = 0.2
# No delay is longer than this (seconds), before jitter.
MAX_DELAY = 2.0
# Each delay is multiplied by a random factor between 1 - JITTER and 1 + JITTER.
JITTER = 0.2


def is_retryable(failure: InventoryError) -> bool:
    """True when a failed call may succeed if it is sent again a moment later."""
    # BEGIN EDITABLE: retryable-failures
    # Timeouts and "try again later" statuses; 400, 404 and 500 would fail the same way again.
    return failure.timeout or failure.status in (502, 503, 504)
    # END EDITABLE: retryable-failures


def backoff_delay(retry: int) -> float:
    """How long to wait (seconds) before retry number `retry` (1 = before the second attempt)."""
    # BEGIN EDITABLE: backoff-delay
    nominal = min(MAX_DELAY, BASE_DELAY * 2 ** min(retry - 1, 20))
    return nominal * random.uniform(1 - JITTER, 1 + JITTER)
    # END EDITABLE: backoff-delay
