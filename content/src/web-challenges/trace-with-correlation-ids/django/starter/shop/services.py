"""The checkout (provided, read-only): prices the cart, converts it, and charges it. Logs under "checkout"."""
import itertools
import logging
import threading
from decimal import Decimal

from . import money, payment_client
from .rates import PER_USD, PRICES, convert

log = logging.getLogger("checkout")

_order_numbers = itertools.count(1001)
_order_lock = threading.Lock()


class InvalidCheckout(Exception):
    """The checkout request is invalid (answered with 400)."""


class PaymentDeclined(Exception):
    """The payment service declined the charge (answered with 402)."""

    def __init__(self, reason):
        super().__init__(f"The payment was declined ({reason}).")
        self.reason = reason


def checkout(data):
    """Returns {"orderRef", "status": "PAID", "currency", "amount", "amountMinor"}."""
    items = data.get("items")
    item_count = len(items) if isinstance(items, list) else 0
    log.info("Checkout started for %s: %s item(s), currency %s", data.get("customerEmail"), item_count, data.get("currency"))
    validate(data)
    total_usd = Decimal("0.00")
    for item in items:
        total_usd += PRICES[item["sku"]] * item["quantity"]
    currency = data["currency"]
    amount = convert(total_usd, currency)
    log.info("Cart total %s USD = %s %s at %s %s per USD", total_usd, amount, currency, PER_USD[currency], currency)
    amount_minor = money.to_minor_units(amount, currency)
    with _order_lock:
        order_ref = f"ord-{next(_order_numbers)}"
    log.info("Order %s: charging %s minor units of %s", order_ref, amount_minor, currency)
    charge = payment_client.charge(order_ref, amount_minor, currency)
    if charge.get("status") != "APPROVED":
        log.warning("Order %s: payment declined (%s)", order_ref, charge.get("reason"))
        raise PaymentDeclined(charge.get("reason"))
    log.info("Order %s paid: %s %s", order_ref, amount, currency)
    return {"orderRef": order_ref, "status": "PAID", "currency": currency, "amount": str(amount), "amountMinor": amount_minor}


def validate(data):
    email = data.get("customerEmail")
    if not isinstance(email, str) or "@" not in email or len(email) > 100:
        raise InvalidCheckout("customerEmail must be an email address.")
    if data.get("currency") not in PER_USD:
        raise InvalidCheckout("currency must be one of USD, EUR, GBP, JPY, KWD.")
    items = data.get("items")
    if not isinstance(items, list) or not 1 <= len(items) <= 20:
        raise InvalidCheckout("items must list 1 to 20 products.")
    for item in items:
        sku = item.get("sku") if isinstance(item, dict) else None
        if not isinstance(sku, str) or sku not in PRICES:
            raise InvalidCheckout(f"Unknown product {sku}.")
        quantity = item.get("quantity")
        if not isinstance(quantity, int) or isinstance(quantity, bool) or not 1 <= quantity <= 10:
            raise InvalidCheckout("quantity must be 1 to 10.")
