"""The supplier files dropped on the import server overnight (provided).

Each feed is a fixed list of rows (dicts with "sku", "name", "unit_price", "stock"),
so every run imports exactly the same data:

- ``acme-2026-12-01``: 500 valid rows (ACME-0001 to ACME-0500);
- ``initech-2026-12-01``: 200 valid rows (INITECH-0001 to INITECH-0200);
- ``umbrella-2026-12-01``: 400 valid rows (UMBRELLA-0001 to UMBRELLA-0400);
- ``globex-2026-12-01``: 300 rows with problems: rows 50, 100, ..., 300 have a blank
  name and rows 75 and 225 a negative price (8 invalid rows); rows 281 to 290 resend
  GLOBEX-0001 to GLOBEX-0010 (with "(resent)" names) and rows 291 to 295 carry
  GLOBEX-9001 to GLOBEX-9005, which are already in the catalog.

In every feed, row i has the unit price (i % 50) + 0.99 and the stock (7 * i) % 100.
"""
from decimal import Decimal


def _price(i):
    return Decimal(f"{i % 50}.99")


def _stock(i):
    return (7 * i) % 100


def _simple(prefix, name, count):
    return [
        {"sku": f"{prefix}-{i:04d}", "name": f"{name} {i}", "unit_price": _price(i), "stock": _stock(i)}
        for i in range(1, count + 1)
    ]


def _globex():
    rows = []
    for i in range(1, 301):
        sku, name, price = f"GLOBEX-{i:04d}", f"Globex item {i}", _price(i)
        if 281 <= i <= 290:
            sku, name = f"GLOBEX-{i - 280:04d}", f"Globex item {i - 280} (resent)"
        elif 291 <= i <= 295:
            sku = f"GLOBEX-900{i - 290}"
        if i % 50 == 0:
            name = "  "
        if i in (75, 225):
            price = Decimal("-1.00")
        rows.append({"sku": sku, "name": name, "unit_price": price, "stock": _stock(i)})
    return rows


FEEDS = {
    "acme-2026-12-01": _simple("ACME", "Acme part", 500),
    "initech-2026-12-01": _simple("INITECH", "Initech item", 200),
    "umbrella-2026-12-01": _simple("UMBRELLA", "Umbrella item", 400),
    "globex-2026-12-01": _globex(),
}


def find_feed(name):
    """The rows of a feed, or None for an unknown feed."""
    return FEEDS.get(name)
