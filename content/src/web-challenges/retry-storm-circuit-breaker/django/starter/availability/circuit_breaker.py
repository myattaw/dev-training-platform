"""The circuit breaker of the inventory service. One instance is shared by every
request (breakers.inventory_breaker()), so its state changes happen under its lock."""
# BEGIN EDITABLE: imports
import math
import threading
# END EDITABLE: imports

CLOSED, OPEN, HALF_OPEN = "CLOSED", "OPEN", "HALF_OPEN"
# Consecutive failed calls that open the circuit.
FAILURE_THRESHOLD = 5
# How long the circuit stays open before it lets a trial call through (milliseconds).
COOLDOWN_MS = 30_000


class CircuitBreaker:
    # BEGIN EDITABLE: breaker-outcomes
    def __init__(self, clock):
        self._clock = clock  # clock.now_ms(): the application's time in milliseconds
        self._lock = threading.Lock()
        # TODO (task "Open the circuit after 5 consecutive failures"): the breaker's state.

    def on_success(self):
        """A call reached the inventory service and it answered."""
        raise NotImplementedError("Not implemented yet.")

    def on_failure(self):
        """A call failed with a retryable failure (the service is in trouble)."""
        raise NotImplementedError("Not implemented yet.")

    def state(self):
        """The current state (CLOSED, OPEN or HALF_OPEN), for diagnostics."""
        raise NotImplementedError("Not implemented yet.")
    # END EDITABLE: breaker-outcomes

    # BEGIN EDITABLE: breaker-permission
    def allow_request(self):
        """Whether a call may go to the inventory service now."""
        # TODO (task "Fail fast while open, then allow one trial call")
        raise NotImplementedError("Not implemented yet.")

    def retry_after_seconds(self):
        """Whole seconds until a call may be allowed again (at least 1), for Retry-After."""
        raise NotImplementedError("Not implemented yet.")
    # END EDITABLE: breaker-permission
