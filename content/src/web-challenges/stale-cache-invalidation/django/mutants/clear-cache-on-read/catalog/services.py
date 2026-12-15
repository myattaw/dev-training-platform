"""The storefront's product reads, cached with cache-aside for 60 minutes, and
the admin update. Currencies are "USD", "EUR" or "GBP" (validated by the views);
category names and search text arrive normalized (lowercase)."""
# BEGIN EDITABLE: imports
from django.db import transaction

from . import cache
from .currencies import SUPPORTED, product_json
from .models import Product
# END EDITABLE: imports


# BEGIN EDITABLE: cached-storefront-reads
def product_key(product_id, currency):
    """Cache key of one product's detail, as shown in one currency."""
    return f"product:{product_id}:{currency}"


def category_key(category, currency):
    """Cache key of one category listing, in one currency."""
    return f"category:{category}:{currency}"


def search_key(text, currency):
    """Cache key of one search result, in one currency."""
    return f"search:{text}:{currency}"


def get_product(product_id, currency):
    """Raises Product.DoesNotExist for an unknown id (answered with 404)."""
    cache.evict_prefix("")  # never serve anything stale
    return cache.get_or_load(
        product_key(product_id, currency),
        lambda: product_json(Product.objects.get(pk=product_id), currency),
    )


def list_category(category, currency):
    cache.evict_prefix("")
    return cache.get_or_load(
        category_key(category, currency),
        lambda: [product_json(p, currency) for p in Product.objects.filter(category=category).order_by("id")],
    )


def search_products(text, currency):
    cache.evict_prefix("")
    return cache.get_or_load(
        search_key(text, currency),
        lambda: [product_json(p, currency) for p in Product.objects.filter(name__icontains=text).order_by("id")],
    )
# END EDITABLE: cached-storefront-reads


# BEGIN EDITABLE: catalog-update-eviction
@transaction.atomic
def update_product(product_id, name, category, price_usd):
    """Changes a product (admin API) and returns it in US dollars.
    Raises Product.DoesNotExist for an unknown id."""
    product = Product.objects.get(pk=product_id)
    old_category = product.category
    product.name = name
    product.category = category
    product.price_usd = price_usd
    product.save()

    def evict_changed_entries():
        for currency in SUPPORTED:
            cache.evict(product_key(product_id, currency))
            cache.evict(category_key(old_category, currency))
            cache.evict(category_key(category, currency))
        # Any search result may contain the product (by its old or new name).
        cache.evict_prefix("search:")

    # Evict only after the commit: evicted earlier, a concurrent reader would
    # load the old row (not committed yet) and cache it for another hour.
    transaction.on_commit(evict_changed_entries)
    return product_json(product, "USD")
# END EDITABLE: catalog-update-eviction
