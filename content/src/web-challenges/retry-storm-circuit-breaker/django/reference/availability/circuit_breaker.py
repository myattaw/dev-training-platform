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
        self._state = CLOSED
        self._failures = 0
        self._opened_at_ms = None
        self._trial_in_flight = False

    def on_success(self):
        """A call reached the inventory service and it answered."""
        with self._lock:
            self._failures = 0
            self._trial_in_flight = False
            self._state = CLOSED

    def on_failure(self):
        """A call failed with a retryable failure (the service is in trouble)."""
        with self._lock:
            self._trial_in_flight = False
            self._failures += 1
            if self._state == HALF_OPEN or self._failures >= FAILURE_THRESHOLD:
                self._state = OPEN
                self._opened_at_ms = self._clock.now_ms()
                self._failures = 0

    def state(self):
        """The current state (CLOSED, OPEN or HALF_OPEN), for diagnostics."""
        with self._lock:
            return self._state
    # END EDITABLE: breaker-outcomes

    # BEGIN EDITABLE: breaker-permission
    def allow_request(self):
        """Whether a call may go to the inventory service now."""
        with self._lock:
            if self._state == OPEN and self._clock.now_ms() >= self._opened_at_ms + COOLDOWN_MS:
                self._state = HALF_OPEN
            if self._state == CLOSED:
                return True
            if self._state == HALF_OPEN and not self._trial_in_flight:
                self._trial_in_flight = True  # the one trial call
                return True
            return False

    def retry_after_seconds(self):
        """Whole seconds until a call may be allowed again (at least 1), for Retry-After."""
        with self._lock:
            if self._state != OPEN:
                return 1  # a trial call is running
            remaining_ms = self._opened_at_ms + COOLDOWN_MS - self._clock.now_ms()
            return max(1, math.ceil(remaining_ms / 1000))
    # END EDITABLE: breaker-permission
