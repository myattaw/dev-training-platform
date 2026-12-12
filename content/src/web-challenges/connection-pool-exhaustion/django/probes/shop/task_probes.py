"""Test-only endpoints added by PracStack for task tests (not part of the
assignment): they call one step of the checkout directly, so each step can be
checked before checkout() uses it."""

from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView

from .checkout_types import OutOfStock, UnknownProduct
from .gateway import PaymentResult
from .services import complete, reserve
from .views import OrderSerializer


class ReserveProbe(APIView):
    def post(self, request, product_id):
        """reserve(product_id, quantity)."""
        try:
            r = reserve(product_id, int(request.query_params["quantity"]))
        except UnknownProduct:
            return Response({"result": "unknown-product"})
        except OutOfStock:
            return Response({"result": "out-of-stock"})
        return Response({"result": "reserved", "orderId": r.order_id, "amount": r.amount})


class CompleteProbe(APIView):
    def post(self, request, order_id):
        """complete(order_id, payment) with an approved or declined payment."""
        approved = request.query_params.get("approved") == "true"
        payment = PaymentResult(approved=True, reference="PAY-PROBE") if approved else PaymentResult(approved=False)
        return Response(OrderSerializer(complete(order_id, payment)).data)


urlpatterns = [
    path("reserve/<int:product_id>", ReserveProbe.as_view()),
    path("complete/<int:order_id>", CompleteProbe.as_view()),
]
