"""The application's clock (provided): it moves only when it is told to, so
cooldowns can be tested without waiting. Backoff sleeps (sleeper.sleep) and
POST /api/_diagnostics/clock/advance move it forward."""
import threading


class AdjustableClock:
    def __init__(self):
        self._lock = threading.Lock()
        self._ms = 0

    def now_ms(self):
        """Milliseconds since the application started (an int; use it like time.monotonic())."""
        with self._lock:
            return self._ms

    def advance_ms(self, ms):
        with self._lock:
            self._ms += int(ms)


# The one clock of the application.
app_clock = AdjustableClock()
