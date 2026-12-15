"""The storefront and admin endpoints, with their validation (provided)."""
from decimal import Decimal

from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from . import services
from .currencies import SUPPORTED
from .models import Product


class ProductUpdateSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=100)
    category = serializers.RegexField(r"^[a-z][a-z-]{1,29}$", max_length=30)
    priceUsd = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=Decimal("0.01"))


def _currency(request):
    code = request.query_params.get("currency", "USD").strip().upper()
    return code if code in SUPPORTED else None


def _bad_currency():
    return Response({"errors": {"currency": ["Currency must be one of USD, EUR, GBP."]}},
                    status=status.HTTP_400_BAD_REQUEST)


def _not_found(product_id):
    return Response({"message": "Product not found.", "productId": product_id}, status=status.HTTP_404_NOT_FOUND)


class ProductDetailView(APIView):
    def get(self, request, pk):
        currency = _currency(request)
        if currency is None:
            return _bad_currency()
        try:
            return Response(services.get_product(pk, currency))
        except Product.DoesNotExist:
            return _not_found(pk)


class CategoryProductsView(APIView):
    def get(self, request, category):
        currency = _currency(request)
        if currency is None:
            return _bad_currency()
        return Response(services.list_category(category.strip().lower(), currency))


class SearchView(APIView):
    def get(self, request):
        currency = _currency(request)
        if currency is None:
            return _bad_currency()
        text = request.query_params.get("q", "").strip().lower()
        if len(text) < 2:
            return Response({"errors": {"q": ["Search text must have at least 2 characters."]}},
                            status=status.HTTP_400_BAD_REQUEST)
        return Response(services.search_products(text, currency))


class AdminProductView(APIView):
    def put(self, request, pk):
        serializer = ProductUpdateSerializer(data=request.data)
        if not serializer.is_valid():
            return Response({"errors": serializer.errors}, status=status.HTTP_400_BAD_REQUEST)
        data = serializer.validated_data
        try:
            return Response(services.update_product(pk, data["name"].strip(), data["category"], data["priceUsd"]))
        except Product.DoesNotExist:
            return _not_found(pk)
