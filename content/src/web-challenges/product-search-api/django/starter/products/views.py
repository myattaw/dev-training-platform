# BEGIN EDITABLE: imports
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Product
from .serializers import ProductSerializer
from .validation import clean, parse_decimal
# END EDITABLE: imports


def parse_price(name, raw, errors):
    """Reads one price parameter (name is minPrice or maxPrice, raw its query-string
    value or None). Returns the price as a Decimal, or None when the parameter is
    missing, blank or invalid; an invalid one also gets an entry in errors."""
    # BEGIN EDITABLE: parse-price
    # TODO (task "Read a price parameter"): clean the value, parse it, reject what is invalid.
    return None
    # END EDITABLE: parse-price


class ProductListView(APIView):
    def get(self, request):
        """GET /api/products?q=&category=&minPrice=&maxPrice="""
        # BEGIN EDITABLE: search
        # TODO (tasks "Validate the price range", "Filter the catalog"). For now it lists every product.
        products = Product.objects.order_by("id")
        return Response(ProductSerializer(products, many=True).data)
        # END EDITABLE: search


class ProductDetailView(APIView):
    def get(self, request, pk):
        """GET /api/products/<id>: one product."""
        # BEGIN EDITABLE: get-by-id
        # TODO (task "Read one product"): 200 with the product, or 404 when there is none.
        return Response(status=status.HTTP_501_NOT_IMPLEMENTED)
        # END EDITABLE: get-by-id
