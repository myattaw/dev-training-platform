"""Object-level authorization for orders: which orders a user may read or change.

Every view that takes an order id goes through here (or should).
"""
# BEGIN EDITABLE: imports
from rest_framework.exceptions import NotFound, PermissionDenied

from .models import Order
# END EDITABLE: imports


def readable_order(user, order_id):
    """The order with this id if `user` may read it: customers their own orders,
    support agents every order. None otherwise, exactly as for an id that does
    not exist."""
    # BEGIN EDITABLE: read-access-check
    # Support agents read every order; customers only their own. Another customer's
    # order is "not found", exactly like an id that does not exist.
    visible = Order.objects.all() if user.is_support else Order.objects.filter(customer=user.username)
    return visible.filter(pk=order_id).first()
    # END EDITABLE: read-access-check


def require_readable(user, order_id):
    """Like readable_order, but a missing or hidden order raises NotFound (404)."""
    order = readable_order(user, order_id)
    if order is None:
        raise NotFound("Order not found.")
    return order


def modifiable_order(user, order_id):
    """The order with this id if `user` may change it (update or cancel). Raises
    NotFound (404) when the user may not see it, and PermissionDenied (403) when
    they may see it but not change it."""
    # BEGIN EDITABLE: write-access-check
    # 404 first: a customer may not learn that someone else's order exists.
    order = require_readable(user, order_id)
    if user.is_support:
        # Support can see the order anyway, so 403 reveals nothing new.
        raise PermissionDenied("Support agents can view orders but not change them.")
    return order
    # END EDITABLE: write-access-check
