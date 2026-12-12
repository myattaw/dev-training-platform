"""Queries for the orders dashboard and the customer pages. The views call these two functions."""
# BEGIN EDITABLE: imports
from .models import SalesOrder
# END EDITABLE: imports


# BEGIN EDITABLE: queries
def dashboard_orders():
    """Every order with its customer and lines, ordered by id (GET /api/orders)."""
    # The customer joined into the orders query; all lines in one extra query.
    return SalesOrder.objects.select_related("customer").prefetch_related("lines").order_by("id")


def customer_orders(customer):
    """One customer's orders with their lines, ordered by id (GET /api/customers/<id>/orders)."""
    return SalesOrder.objects.filter(customer=customer).prefetch_related("lines").order_by("id")
# END EDITABLE: queries
