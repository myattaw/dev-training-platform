"""Where the rollout stands (provided, read-only). The diagnostics endpoints move it forward.

In production, the code that runs after the contract step is a later release (or a feature
flag flipped by the deploy). Here one build runs through every phase, so your code asks
`old_column_dropped()` which schema it is running against.
"""
import threading

RELEASE_1 = "RELEASE_1"  # release 1's schema: customers(id, name, phone)
EXPANDED = "EXPANDED"  # your expand migration ran
CONTRACTED = "CONTRACTED"  # your contract migration ran

_lock = threading.Lock()
_state = {"phase": RELEASE_1, "legacy_running": True}


def phase():
    return _state["phase"]


def old_column_dropped():
    """True once the contract migration ran: from then on, code must not touch `phone`."""
    return _state["phase"] == CONTRACTED


def legacy_running():
    """True while release 1 instances still serve traffic (and write only `phone`)."""
    return _state["legacy_running"]


def _set(**changes):
    with _lock:
        _state.update(changes)
