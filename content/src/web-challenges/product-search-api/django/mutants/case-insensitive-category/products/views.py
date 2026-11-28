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
    text = clean(raw)
    if text is None:
        return None
    value = parse_decimal(text)
    if value is None:
        errors[name] = [f"{name} must be a number."]
        return None
    if value < 0:
        errors[name] = [f"{name} must not be negative."]
        return None
    return value
    # END EDITABLE: parse-price


class ProductListView(APIView):
    def get(self, request):
        """GET /api/products?q=&category=&minPrice=&maxPrice="""
        # BEGIN EDITABLE: search
        params = request.query_params
        errors = {}
        min_price = parse_price("minPrice", params.get("minPrice"), errors)
        max_price = parse_price("maxPrice", params.get("maxPrice"), errors)
        if min_price is not None and max_price is not None and min_price > max_price:
            errors["maxPrice"] = ["maxPrice must be greater than or equal to minPrice."]
        if errors:
            return Response({"errors": errors}, status=status.HTTP_400_BAD_REQUEST)

        products = Product.objects.all()
        text = clean(params.get("q"))
        if text is not None:
            products = products.filter(name__icontains=text)
        category = clean(params.get("category"))
        if category is not None:
            products = products.filter(category__iexact=category)
        if min_price is not None:
            products = products.filter(price__gte=min_price)
        if max_price is not None:
            products = products.filter(price__lte=max_price)
        return Response(ProductSerializer(products.order_by("id"), many=True).data)
        # END EDITABLE: search


class ProductDetailView(APIView):
    def get(self, request, pk):
        """GET /api/products/<id>: one product."""
        # BEGIN EDITABLE: get-by-id
        product = Product.objects.filter(pk=pk).first()
        if product is None:
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(ProductSerializer(product).data)
        # END EDITABLE: get-by-id
