"""The currencies the storefront shows prices in, with fixed rates (provided)."""
from decimal import ROUND_HALF_UP, Decimal

SUPPORTED = ("USD", "EUR", "GBP")

_RATES_FROM_USD = {"USD": Decimal("1"), "EUR": Decimal("0.92"), "GBP": Decimal("0.79")}


def convert(price_usd, currency):
    """A US dollar price in the currency, rounded half up to cents."""
    return (price_usd * _RATES_FROM_USD[currency]).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def product_json(product, currency):
    """A product as the storefront shows it: the price in one currency."""
    return {
        "id": product.id,
        "name": product.name,
        "category": product.category,
        "price": convert(product.price_usd, currency),
        "currency": currency,
    }
