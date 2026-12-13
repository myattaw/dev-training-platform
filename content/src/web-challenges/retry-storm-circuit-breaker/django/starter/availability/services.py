"""Product availability for the product page, from the inventory service."""
# BEGIN EDITABLE: imports
from . import fake_inventory, retry_policy, sleeper
from .breakers import inventory_breaker
from .errors import CircuitOpen, InventoryError
# END EDITABLE: imports


def availability(sku):
    """The stock of one product (a StockLevel). Raises InventoryError when the
    inventory service fails, or CircuitOpen when the circuit is open."""
    # BEGIN EDITABLE: retry-loop
    # "The inventory service is flaky": try again right away, up to 5 times.
    failure = None
    for attempt in range(1, 6):
        try:
            return fake_inventory.fetch_stock(sku)
        except InventoryError as e:
            failure = e
            print(f"[availability] attempt {attempt} for {sku} failed: {e}", flush=True)
    raise failure
    # END EDITABLE: retry-loop
