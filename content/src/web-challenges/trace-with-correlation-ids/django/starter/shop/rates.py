"""Products, prices and exchange rates (provided, read-only)."""
from decimal import ROUND_HALF_UP, Decimal

# Prices in USD.
PRICES = {
    "MUG-SET": Decimal("24.50"),
    "GRINDER": Decimal("89.90"),
    "KETTLE": Decimal("64.00"),
    "ESPRESSO": Decimal("1299.00"),
    "SCALE": Decimal("32.00"),
}

# Today's exchange rates, per 1 USD.
PER_USD = {
    "USD": Decimal("1"),
    "EUR": Decimal("0.92"),
    "GBP": Decimal("0.79"),
    "JPY": Decimal("151.20"),
    "KWD": Decimal("0.3071"),
}

# The number of decimals of each currency (ISO 4217): 2 for USD, 0 for JPY, 3 for KWD.
CURRENCY_DECIMALS = {"USD": 2, "EUR": 2, "GBP": 2, "JPY": 0, "KWD": 3}


def convert(usd, currency):
    """A USD amount in `currency`, rounded half up to the currency's number of decimals."""
    exponent = Decimal(1).scaleb(-CURRENCY_DECIMALS[currency])
    return (usd * PER_USD[currency]).quantize(exponent, rounding=ROUND_HALF_UP)
