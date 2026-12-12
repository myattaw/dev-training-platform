"""The import rules for one row (provided)."""


def is_valid_row(row):
    """A row is valid when its SKU is not blank and has at most 40 characters, its
    name is not blank and has at most 120 characters (after trimming), its unit
    price is 0 or more, and its stock is 0 or more."""
    sku, name = row.get("sku"), row.get("name")
    price, stock = row.get("unit_price"), row.get("stock")
    return (
        isinstance(sku, str) and sku.strip() != "" and len(sku) <= 40
        and isinstance(name, str) and name.strip() != "" and len(name.strip()) <= 120
        and price is not None and price >= 0
        and isinstance(stock, int) and stock >= 0
    )


def new_product(row):
    """A new (unsaved) Product from a valid row; the name is trimmed."""
    from .models import Product

    return Product(sku=row["sku"], name=row["name"].strip(), unit_price=row["unit_price"], stock=row["stock"])
