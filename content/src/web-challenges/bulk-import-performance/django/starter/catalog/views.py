"""The import and catalog endpoints (provided)."""
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from . import services
from .feeds import FEEDS, find_feed
from .models import Product


class ProductSerializer(serializers.ModelSerializer):
    unitPrice = serializers.DecimalField(source="unit_price", max_digits=10, decimal_places=2)

    class Meta:
        model = Product
        fields = ["id", "sku", "name", "unitPrice", "stock"]


class FeedListView(APIView):
    def get(self, request):
        """The available feeds and their number of rows."""
        return Response({name: len(rows) for name, rows in FEEDS.items()})


class ImportView(APIView):
    def post(self, request, feed):
        rows = find_feed(feed)
        if rows is None:
            return Response({"message": "Unknown feed."}, status=status.HTTP_404_NOT_FOUND)
        return Response(services.import_feed(feed, rows))


class ProductDetailView(APIView):
    def get(self, request, sku):
        product = Product.objects.filter(sku=sku).first()
        if product is None:
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(ProductSerializer(product).data)
