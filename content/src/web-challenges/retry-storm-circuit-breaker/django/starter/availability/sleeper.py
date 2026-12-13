"""Waits between attempts (provided). Use sleeper.sleep instead of time.sleep:
instead of blocking, it records the requested delay (GET
/api/_diagnostics/inventory-calls) and moves the application's clock forward by
it, so tests stay fast."""
from . import recorder
from .clock import app_clock


def sleep(seconds):
    ms = round(seconds * 1000)
    recorder.record_sleep(ms)
    app_clock.advance_ms(ms)
    print(f"[sleeper] t={app_clock.now_ms()} ms slept {ms} ms before retrying", flush=True)
