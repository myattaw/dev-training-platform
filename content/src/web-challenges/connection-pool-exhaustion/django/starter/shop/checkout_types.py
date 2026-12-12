"""Types used by the checkout (provided)."""
from dataclasses import dataclass
from decimal import Decimal


class UnknownProduct(Exception):
    """No product with this id (answered with 404). Raised inside transaction.atomic(), it rolls it back."""

    def __init__(self, product_id):
        super().__init__("Unknown product.")
        self.product_id = product_id


class OutOfStock(Exception):
    """Not enough stock (answered with 409). Raised inside transaction.atomic(), it rolls it back."""

    def __init__(self, product_id):
        super().__init__("Not enough stock.")
        self.product_id = product_id


@dataclass(frozen=True)
class Reservation:
    """A stored PENDING_PAYMENT order whose stock is taken, and the amount to charge."""

    order_id: int
    amount: Decimal
