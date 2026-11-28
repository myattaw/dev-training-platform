# BEGIN EDITABLE: imports
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from . import services
from .models import Order, Product
from .serializers import OrderInputSerializer, OrderSerializer, ProductSerializer
# END EDITABLE: imports


def not_found():
    return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)


class ProductListView(APIView):
    def get(self, request):
        """GET /api/products"""
        return Response(ProductSerializer(Product.objects.order_by("id"), many=True).data)


class ProductDetailView(APIView):
    def get(self, request, pk):
        """GET /api/products/<id>"""
        product = Product.objects.filter(pk=pk).first()
        if product is None:
            return not_found()
        return Response(ProductSerializer(product).data)


class OrderListView(APIView):
    def post(self, request):
        """POST /api/orders: place an order."""
        # BEGIN EDITABLE: create
        # TODO (task "Answer POST /api/orders"): validate with OrderInputSerializer, call
        # services.place_order, and answer 400 {"errors": ...}, 409 {"message", "productId"}
        # or 201 with a Location header and the order (OrderSerializer).
        return Response(status=status.HTTP_501_NOT_IMPLEMENTED)
        # END EDITABLE: create


class OrderDetailView(APIView):
    def get(self, request, pk):
        """GET /api/orders/<id>: one order."""
        # BEGIN EDITABLE: get-by-id
        # TODO (task "Read one order"): 200 with the order, or 404 (not_found()).
        return Response(status=status.HTTP_501_NOT_IMPLEMENTED)
        # END EDITABLE: get-by-id
