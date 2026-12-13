"""Shipping quotes for the checkout page."""
# BEGIN EDITABLE: imports
import time

from . import carrier_client, last_known
from .quote_types import CarrierError, ShippingQuote
# END EDITABLE: imports

# The whole quote, every attempt included, must fit in this budget (seconds).
QUOTE_BUDGET = 0.8
# Attempts per quote: the carrier sometimes drops a connection, and a second try usually works.
MAX_ATTEMPTS = 2


def quote(zip_code, weight_kg):
    """The quote for a parcel: the carrier's rate, or an estimate when the carrier cannot answer in time."""
    # BEGIN EDITABLE: quote-within-budget
    deadline = time.monotonic() + QUOTE_BUDGET
    for attempt in range(1, MAX_ATTEMPTS + 1):
        remaining = deadline - time.monotonic()
        if remaining < 0.05:
            break  # no time left for another attempt
        try:
            carrier_quote = carrier_client.fetch_quote(zip_code, weight_kg, remaining)
            last_known.remember(zip_code, weight_kg, carrier_quote.amount)
            return ShippingQuote.from_carrier(zip_code, weight_kg, carrier_quote)
        except CarrierError as e:
            print(f"[quotes] carrier attempt {attempt} of {MAX_ATTEMPTS} failed: {e}", flush=True)
    return fallback(zip_code, weight_kg)
    # END EDITABLE: quote-within-budget


def fallback(zip_code, weight_kg):
    """The estimate given when the carrier has no answer in time: the last known rate, or the flat rate."""
    # BEGIN EDITABLE: fallback-quote
    amount = last_known.find(zip_code, weight_kg)
    if amount is not None:
        return ShippingQuote.last_known(zip_code, weight_kg, amount)
    return ShippingQuote.flat_rate(zip_code, weight_kg)
    # END EDITABLE: fallback-quote
