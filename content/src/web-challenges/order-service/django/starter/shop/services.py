"""Business rules for orders."""

# BEGIN EDITABLE: imports
from decimal import ROUND_HALF_UP, Decimal

from django.db import transaction
from django.db.models import F

from .models import Order, OrderLine, Product
# END EDITABLE: imports

#: A subtotal of this much or more gets the volume discount.
DISCOUNT_THRESHOLD = Decimal("200.00")
DISCOUNT_RATE = Decimal("0.10")
CENT = Decimal("0.01")


class InsufficientStock(Exception):
    """Not enough stock for a product (the first one in line order)."""

    def __init__(self, product_id):
        super().__init__(f"Not enough stock for product {product_id}.")
        self.product_id = product_id


def discount_for(subtotal):
    """The volume discount for a subtotal: 10% rounded half-up to cents from 200.00, else 0.00."""
    # BEGIN EDITABLE: discount
    # TODO (task "Compute the discount").
    return Decimal("0.00")
    # END EDITABLE: discount


def place_order(customer_id, lines):
    """Places an order for validated input and returns the stored Order.

    `lines` is a list of {"productId": int, "quantity": int}. Raises
    InsufficientStock for the first product (in line order) that is short.
    """
    # BEGIN EDITABLE: place
    # TODO (tasks "Check stock for the whole order", "Compute the amounts",
    # "Store the order, all or nothing"): everything inside one transaction.atomic().
    raise NotImplementedError("Not implemented yet: place_order")
    # END EDITABLE: place
