"""Shipping quotes for the checkout page."""
# BEGIN EDITABLE: imports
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
    failure = None
    for attempt in range(1, MAX_ATTEMPTS + 1):
        try:
            carrier_quote = carrier_client.fetch_quote(zip_code, weight_kg, QUOTE_BUDGET)
            last_known.remember(zip_code, weight_kg, carrier_quote.amount)
            return ShippingQuote.from_carrier(zip_code, weight_kg, carrier_quote)
        except CarrierError as e:
            failure = e
            print(f"[quotes] carrier attempt {attempt} of {MAX_ATTEMPTS} failed: {e}", flush=True)
    raise failure
    # END EDITABLE: quote-within-budget


def fallback(zip_code, weight_kg):
    """The estimate given when the carrier has no answer in time: the last known rate, or the flat rate."""
    # BEGIN EDITABLE: fallback-quote
    # TODO (task "Answer with an estimate"): the last known rate for this ZIP code and
    # weight (last_known.find), or else the flat rate; both are marked estimated.
    raise NotImplementedError("Not implemented yet.")
    # END EDITABLE: fallback-quote
