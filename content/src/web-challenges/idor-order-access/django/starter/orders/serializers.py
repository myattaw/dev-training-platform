"""JSON shapes of orders, items and invoices (provided)."""


def order_json(order):
    return {
        "id": order.id,
        "orderNumber": order.order_number,
        "customer": order.customer,
        "status": order.status,
        "shippingAddress": order.shipping_address,
        "totalCents": order.total_cents,
    }


def item_json(item):
    return {
        "id": item.id,
        "orderId": item.order_id,
        "sku": item.sku,
        "name": item.name,
        "quantity": item.quantity,
        "unitPriceCents": item.unit_price_cents,
    }


def invoice_json(invoice):
    return {
        "invoiceNumber": invoice.invoice_number,
        "orderId": invoice.order_id,
        "billingName": invoice.billing_name,
        "billingAddress": invoice.billing_address,
        "totalCents": invoice.total_cents,
    }
