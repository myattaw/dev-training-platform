"""Imports supplier feeds into the catalog."""
# BEGIN EDITABLE: imports
from django.db import transaction

from .models import Product
from .validation import is_valid_row, new_product
# END EDITABLE: imports


# BEGIN EDITABLE: import-feed
def import_feed(feed, rows):
    """Imports the rows of a feed: invalid rows are rejected, a row whose SKU is
    already in the catalog or earlier in the feed is a duplicate (the first one
    wins), every other row becomes a new product. Returns the summary."""
    valid = [row for row in rows if is_valid_row(row)]
    with transaction.atomic():
        # One query for every SKU of the feed that is already in the catalog.
        seen = set(Product.objects.filter(sku__in=[row["sku"] for row in valid]).values_list("sku", flat=True))
        to_insert = []
        duplicates = 0
        for row in valid:
            if row["sku"] in seen:
                duplicates += 1
                continue
            seen.add(row["sku"])
            to_insert.append(new_product(row))
        # Multi-row INSERT statements, 200 rows each.
        Product.objects.bulk_create(to_insert, batch_size=200)
    return {
        "feed": feed,
        "rows": len(rows),
        "imported": len(to_insert),
        "duplicates": duplicates,
        "rejected": len(rows) - len(valid),
    }
# END EDITABLE: import-feed
