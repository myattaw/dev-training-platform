"""Test-only endpoints added by PracStack for task tests (not part of the
assignment): they run one piece of the project directly, so each task can be
checked before the view that uses it is written."""

from decimal import Decimal

from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView

from .serializers import OrderInputSerializer, OrderSerializer
from .services import InsufficientStock, discount_for, place_order


class ValidateProbe(APIView):
    def post(self, request):
        """OrderInputSerializer's validation, reported as {errors}."""
        serializer = OrderInputSerializer(data=request.data)
        serializer.is_valid()
        return Response({"errors": serializer.errors})


class DiscountProbe(APIView):
    def post(self, request):
        """discount_for(subtotal)."""
        return Response({"discount": discount_for(Decimal(str(request.data["subtotal"])))})


class PlaceProbe(APIView):
    def post(self, request):
        """place_order(customer_id, lines) with the lines as given."""
        try:
            order = place_order(request.data.get("customerId"), request.data.get("lines") or [])
        except InsufficientStock as short:
            return Response({"result": "insufficient-stock", "productId": short.product_id})
        return Response({"result": "created", "order": OrderSerializer(order).data})


urlpatterns = [
    path("validate", ValidateProbe.as_view()),
    path("discount", DiscountProbe.as_view()),
    path("place", PlaceProbe.as_view()),
]
