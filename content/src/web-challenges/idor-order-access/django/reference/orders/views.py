# BEGIN EDITABLE: imports
from rest_framework.exceptions import NotFound
from rest_framework.response import Response
from rest_framework.views import APIView

from .access import modifiable_order, require_readable
from .models import Invoice, Order, OrderItem
from .pagination import paginate
from .serializers import invoice_json, item_json, order_json
# END EDITABLE: imports


class MeView(APIView):
    def get(self, request):
        """GET /api/me: who the bearer token belongs to (provided; handy in the HTTP client)."""
        return Response({"username": request.user.username, "role": request.user.role})


class OrderListView(APIView):
    def get(self, request):
        """GET /api/orders?page=0&size=10&customer=dana: one page of orders, oldest first."""
        user = request.user
        customer = request.query_params.get("customer")
        # BEGIN EDITABLE: owner-scoped-list
        # Customers: always their own orders, whatever ?customer= says. Support: every
        # order, optionally filtered by ?customer=. The filter runs in SQL, so paging
        # and counts are right.
        if not user.is_support:
            orders = Order.objects.filter(customer=user.username)
        elif customer is not None:
            orders = Order.objects.filter(customer=customer)
        else:
            orders = Order.objects.all()
        # END EDITABLE: owner-scoped-list
        return Response(paginate(request, orders.order_by("id"), order_json))


class OrderDetailView(APIView):
    def get(self, request, order_id):
        return Response(order_json(require_readable(request.user, order_id)))

    def patch(self, request, order_id):
        """PATCH /api/orders/<id> with {"shippingAddress": "..."}."""
        order = modifiable_order(request.user, order_id)
        data = request.data if isinstance(request.data, dict) else {}
        address = str(data.get("shippingAddress") or "").strip()
        if not address or len(address) > 200:
            return Response({"errors": {"shippingAddress": "Enter an address of 1 to 200 characters."}}, status=400)
        order.shipping_address = address
        order.save(update_fields=["shipping_address"])
        return Response(order_json(order))

    def delete(self, request, order_id):
        """DELETE /api/orders/<id>: cancels the order (its items and invoice are deleted with it)."""
        modifiable_order(request.user, order_id).delete()
        return Response(status=204)


class OrderItemListView(APIView):
    def get(self, request, order_id):
        order = require_readable(request.user, order_id)
        return Response([item_json(item) for item in order.items.all()])


class OrderItemDetailView(APIView):
    def get(self, request, order_id, item_id):
        """Added in release 4.2 for the "Track a parcel" page."""
        # BEGIN EDITABLE: item-route-check
        order = require_readable(request.user, order_id)
        # The item must belong to THIS order, or any item id could be read through an own order.
        item = order.items.filter(pk=item_id).first()
        if item is None:
            raise NotFound("Item not found.")
        # END EDITABLE: item-route-check
        return Response(item_json(item))


class InvoiceView(APIView):
    def get(self, request, order_id):
        """Added in release 4.3 for the "Download invoice" button."""
        # BEGIN EDITABLE: invoice-route-check
        order = require_readable(request.user, order_id)
        invoice = Invoice.objects.filter(order=order).first()
        if invoice is None:
            raise NotFound("Order not found.")
        # END EDITABLE: invoice-route-check
        return Response(invoice_json(invoice))
