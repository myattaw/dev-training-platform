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
    breaker = inventory_breaker()
    attempt = 1
    while True:
        if not breaker.allow_request():
            raise CircuitOpen(breaker.retry_after_seconds())
        try:
            stock = fake_inventory.fetch_stock(sku)
        except InventoryError as e:
            if not retry_policy.is_retryable(e):
                breaker.on_success()  # the service answered: it is up
                raise
            breaker.on_failure()
            print(f"[availability] attempt {attempt} of {retry_policy.MAX_ATTEMPTS} for {sku} failed: {e}", flush=True)
            if attempt >= retry_policy.MAX_ATTEMPTS:
                raise
            sleeper.sleep(retry_policy.backoff_delay(attempt))
            attempt += 1
            continue
        breaker.on_success()
        return stock
    # END EDITABLE: retry-loop
