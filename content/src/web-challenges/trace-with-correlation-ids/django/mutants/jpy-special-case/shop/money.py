"""Turns amounts into what the payment service expects."""

# BEGIN EDITABLE: imports
from .rates import CURRENCY_DECIMALS
# END EDITABLE: imports


def to_minor_units(amount, currency):
    """The amount in the currency's minor unit, for the payment service: Decimal("19.99") USD is 1999.

    `amount` already has the currency's number of decimals (rates.convert rounds it).
    """
    # BEGIN EDITABLE: minor-units
    if currency == "JPY":
        return int(amount)
    return int(amount * 100)
    # END EDITABLE: minor-units
