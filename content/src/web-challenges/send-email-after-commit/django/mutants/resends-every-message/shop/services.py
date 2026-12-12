"""Placing orders, and the outbox relay."""

# BEGIN EDITABLE: imports
from decimal import Decimal

from django.db import transaction

from . import mail
from .models import Order, OutboxMessage, Product
# END EDITABLE: imports


class UnknownProduct(Exception):
    """The order names a product that does not exist (answered with 404)."""

    def __init__(self, product_id):
        super().__init__(f"Unknown product {product_id}.")
        self.product_id = product_id


class OutOfStock(Exception):
    """A product has less stock than the order needs (answered with 409)."""

    def __init__(self, product_id):
        super().__init__(f"Not enough stock for product {product_id}.")
        self.product_id = product_id


def confirmation_email(order):
    """The "your order is confirmed" email of an order, as (to, subject, body)."""
    return (
        order.customer_email,
        f"Your order #{order.pk} is confirmed",
        f"Thank you for your order #{order.pk} (total {order.total}).",
    )


def place_order(customer_email, lines):
    """Places an order in one transaction and returns it.

    `lines` is a list of {"productId": int, "quantity": int}. A failed order
    (UnknownProduct, OutOfStock) leaves nothing behind in the database.
    """
    with transaction.atomic():
        total = Decimal("0.00")
        for line in lines:
            product = Product.objects.filter(pk=line["productId"]).first()
            if product is None:
                raise UnknownProduct(line["productId"])
            total += product.price * line["quantity"]
        order = Order.objects.create(customer_email=customer_email, total=total)
        to, subject, body = confirmation_email(order)

        # BEGIN EDITABLE: confirmation
        # An outbox row in the same transaction: committed with the order, or rolled back with it.
        # dispatch_outbox sends it after the commit, and retries it until the mail server accepts it.
        OutboxMessage.objects.create(recipient=to, subject=subject, body=body)
        # END EDITABLE: confirmation

        # Reserve stock last: it can still fail, and then the whole order rolls back.
        for line in lines:
            product = Product.objects.select_for_update().get(pk=line["productId"])
            if product.stock < line["quantity"]:
                raise OutOfStock(product.pk)
            product.stock -= line["quantity"]
            product.save(update_fields=["stock"])
        return order


def dispatch_outbox():
    """The outbox relay: sends every PENDING message, oldest first.

    Returns {"sent": <messages sent>, "failed": <messages that failed and stay pending>}.
    In production a scheduler calls it every few seconds; here POST /api/outbox/dispatch
    calls it (the tests do, and so can you).
    """
    # BEGIN EDITABLE: dispatch
    sent = failed = 0
    # Wrong: SENT messages are sent again.
    for message in OutboxMessage.objects.order_by("id"):
        try:
            mail.send(message.recipient, message.subject, message.body)
        except mail.MailDeliveryError as error:
            # Stays PENDING: the next run retries it. The other messages still go out.
            message.record_failure(str(error))
            failed += 1
        else:
            message.record_success()  # only after the gateway accepted it
            sent += 1
    return {"sent": sent, "failed": failed}
    # END EDITABLE: dispatch
