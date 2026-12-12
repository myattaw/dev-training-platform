"""The checkout, order and product endpoints (provided)."""
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from . import services
from .checkout_types import OutOfStock, UnknownProduct
from .models import PAID, Order, Product


class CheckoutInputSerializer(serializers.Serializer):
    productId = serializers.IntegerField()
    quantity = serializers.IntegerField(min_value=1, max_value=10)
    cardToken = serializers.CharField(max_length=100)


class OrderSerializer(serializers.ModelSerializer):
    productId = serializers.IntegerField(source="product_id")
    paymentReference = serializers.CharField(source="payment_reference", allow_null=True)

    class Meta:
        model = Order
        fields = ["id", "productId", "quantity", "amount", "status", "paymentReference"]


class ProductSerializer(serializers.ModelSerializer):
    unitPrice = serializers.DecimalField(source="unit_price", max_digits=10, decimal_places=2)

    class Meta:
        model = Product
        fields = ["id", "name", "unitPrice", "stock"]


class CheckoutView(APIView):
    def post(self, request):
        serializer = CheckoutInputSerializer(data=request.data)
        if not serializer.is_valid():
            return Response({"errors": serializer.errors}, status=status.HTTP_400_BAD_REQUEST)
        data = serializer.validated_data
        try:
            order = services.checkout(data["productId"], data["quantity"], data["cardToken"])
        except UnknownProduct as e:
            return Response({"message": str(e), "productId": e.product_id}, status=status.HTTP_404_NOT_FOUND)
        except OutOfStock as e:
            return Response({"message": str(e), "productId": e.product_id}, status=status.HTTP_409_CONFLICT)
        body = OrderSerializer(order).data
        if order.status == PAID:
            return Response(body, status=status.HTTP_201_CREATED, headers={"Location": f"/api/orders/{order.id}"})
        return Response(body, status=status.HTTP_402_PAYMENT_REQUIRED)


class OrderDetailView(APIView):
    def get(self, request, pk):
        order = Order.objects.filter(pk=pk).first()
        if order is None:
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(OrderSerializer(order).data)


class ProductDetailView(APIView):
    def get(self, request, pk):
        product = Product.objects.filter(pk=pk).first()
        if product is None:
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(ProductSerializer(product).data)
