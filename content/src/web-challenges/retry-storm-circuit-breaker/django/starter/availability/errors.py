"""Inventory results and errors (provided)."""
from dataclasses import dataclass


@dataclass(frozen=True)
class StockLevel:
    """How many units of a product the warehouse has."""

    sku: str
    available: int


class InventoryError(Exception):
    """A failed call to the inventory service: an HTTP error status, or a timeout
    (no answer within the client's 1-second timeout; `status` is 0)."""

    def __init__(self, status, timeout, sku, message):
        super().__init__(message)
        self.status = status  # 400, 404, 500, 502, 503, 504, or 0 for a timeout
        self.timeout = timeout  # True when the call timed out
        self.sku = sku


class CircuitOpen(Exception):
    """Raised instead of calling the inventory service while the circuit is open.
    The view answers 503 with a Retry-After header."""

    def __init__(self, retry_after_seconds):
        super().__init__("the inventory circuit is open")
        self.retry_after_seconds = retry_after_seconds
