"""Turns amounts into what the payment service expects."""

# BEGIN EDITABLE: imports
from .rates import CURRENCY_DECIMALS
# END EDITABLE: imports


def to_minor_units(amount, currency):
    """The amount in the currency's minor unit, for the payment service: Decimal("19.99") USD is 1999.

    `amount` already has the currency's number of decimals (rates.convert rounds it).
    """
    # BEGIN EDITABLE: minor-units
    # JPY has no minor unit, KWD has three decimals: shift by the currency's own number of decimals.
    return int(amount.scaleb(CURRENCY_DECIMALS[currency]))
    # END EDITABLE: minor-units
