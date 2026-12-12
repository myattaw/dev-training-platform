"""Orders, products and the outbox (provided, read-only)."""
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from . import services
from .models import Order, OutboxMessage, Product


def order_json(order):
    return {"id": order.pk, "customerEmail": order.customer_email, "total": order.total, "status": order.status}


def valid_lines(lines):
    if not isinstance(lines, list) or not lines:
        return False
    for line in lines:
        if not isinstance(line, dict):
            return False
        product_id, quantity = line.get("productId"), line.get("quantity")
        if not isinstance(product_id, int) or not isinstance(quantity, int) or not 1 <= quantity <= 100:
            return False
    return True


class ProductListView(APIView):
    def get(self, request):
        return Response(
            [{"id": p.pk, "name": p.name, "price": p.price, "stock": p.stock} for p in Product.objects.all()]
        )


class OrderListView(APIView):
    def get(self, request):
        """GET /api/orders?email=...: the orders of a customer, oldest first."""
        orders = Order.objects.filter(customer_email=request.query_params.get("email", ""))
        return Response([order_json(o) for o in orders])

    def post(self, request):
        """POST /api/orders: place an order."""
        data = request.data if isinstance(request.data, dict) else {}
        email = data.get("customerEmail")
        if not isinstance(email, str) or "@" not in email or not valid_lines(data.get("lines")):
            return Response({"error": "invalid-request"}, status=status.HTTP_400_BAD_REQUEST)
        try:
            order = services.place_order(email, data["lines"])
        except services.UnknownProduct as e:
            return Response({"error": "unknown-product", "productId": e.product_id}, status=status.HTTP_404_NOT_FOUND)
        except services.OutOfStock as e:
            return Response({"error": "out-of-stock", "productId": e.product_id}, status=status.HTTP_409_CONFLICT)
        return Response(order_json(order), status=status.HTTP_201_CREATED, headers={"Location": f"/api/orders/{order.pk}"})


class OrderDetailView(APIView):
    def get(self, request, pk):
        order = Order.objects.filter(pk=pk).first()
        if order is None:
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(order_json(order))


class OutboxListView(APIView):
    def get(self, request):
        """GET /api/outbox?recipient=...: the outbox messages of a recipient, oldest first."""
        messages = OutboxMessage.objects.filter(recipient=request.query_params.get("recipient", ""))
        return Response(
            [
                {
                    "id": m.pk,
                    "recipient": m.recipient,
                    "subject": m.subject,
                    "status": m.status,
                    "attempts": m.attempts,
                    "lastError": m.last_error,
                }
                for m in messages
            ]
        )


class OutboxDispatchView(APIView):
    def post(self, request):
        """POST /api/outbox/dispatch: run the relay once (a scheduler does this in production)."""
        return Response(services.dispatch_outbox())
