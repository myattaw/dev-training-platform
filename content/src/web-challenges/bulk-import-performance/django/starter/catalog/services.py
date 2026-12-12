"""Imports supplier feeds into the catalog."""
# BEGIN EDITABLE: imports
from .models import Product
from .validation import is_valid_row, new_product
# END EDITABLE: imports


# BEGIN EDITABLE: import-feed
def import_feed(feed, rows):
    """Imports the rows of a feed: invalid rows are rejected, a row whose SKU is
    already in the catalog or earlier in the feed is a duplicate (the first one
    wins), every other row becomes a new product. Returns the summary."""
    imported = duplicates = rejected = 0
    seen = set()
    for row in rows:
        if not is_valid_row(row):
            rejected += 1
            continue
        if row["sku"] in seen or Product.objects.filter(sku=row["sku"]).exists():
            duplicates += 1
            continue
        seen.add(row["sku"])
        new_product(row).save()
        imported += 1
    return {"feed": feed, "rows": len(rows), "imported": imported, "duplicates": duplicates, "rejected": rejected}
# END EDITABLE: import-feed
