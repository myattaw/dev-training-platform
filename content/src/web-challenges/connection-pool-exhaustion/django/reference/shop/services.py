"""Checkout: reserve the stock, charge the card, record the outcome."""
# BEGIN EDITABLE: imports
from django.db import transaction
from django.db.models import F

from . import gateway
from .checkout_types import OutOfStock, Reservation, UnknownProduct
from .models import PAID, PAYMENT_FAILED, Order, Product
# END EDITABLE: imports


# BEGIN EDITABLE: reserve
def reserve(product_id, quantity):
    """Step 1: checks the product, takes the stock and stores a PENDING_PAYMENT order.
    Raises UnknownProduct or OutOfStock (and changes nothing). Returns a Reservation."""
    with transaction.atomic():
        product = Product.objects.filter(pk=product_id).first()
        if product is None:
            raise UnknownProduct(product_id)
        taken = Product.objects.filter(pk=product_id, stock__gte=quantity).update(stock=F("stock") - quantity)
        if not taken:
            raise OutOfStock(product_id)
        amount = product.unit_price * quantity
        order = Order.objects.create(product=product, quantity=quantity, amount=amount)
    return Reservation(order_id=order.id, amount=amount)
# END EDITABLE: reserve


# BEGIN EDITABLE: complete
def complete(order_id, payment):
    """Step 3: records the gateway's answer on the order: PAID with the payment
    reference, or PAYMENT_FAILED with the stock given back. Returns the order."""
    with transaction.atomic():
        order = Order.objects.get(pk=order_id)
        if payment.approved:
            order.status = PAID
            order.payment_reference = payment.reference
        else:
            order.status = PAYMENT_FAILED
            Product.objects.filter(pk=order.product_id).update(stock=F("stock") + order.quantity)
        order.save()
    return order
# END EDITABLE: complete


# BEGIN EDITABLE: checkout
def checkout(product_id, quantity, card_token):
    """Places an order and charges the card. Returns the order (PAID or PAYMENT_FAILED)."""
    # No transaction here: the gateway is called while the database is free.
    reservation = reserve(product_id, quantity)

    # The payment provider answers in about 800 ms.
    payment = gateway.charge(reservation.order_id, reservation.amount, card_token)

    return complete(reservation.order_id, payment)
# END EDITABLE: checkout
