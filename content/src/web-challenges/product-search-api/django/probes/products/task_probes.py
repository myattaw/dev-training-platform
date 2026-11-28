"""Test-only endpoints added by PracStack for task tests (not part of the
assignment): they run one piece of the project directly, so each task can be
checked before the view that uses it is written."""

from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView

from .views import parse_price


class ParsePriceProbe(APIView):
    def post(self, request):
        """parse_price(name, raw, errors), reported as {price, errors}."""
        errors = {}
        price = parse_price(request.data.get("name", "minPrice"), request.data.get("raw"), errors)
        return Response({"price": None if price is None else float(price), "errors": errors})


urlpatterns = [path("parse-price", ParsePriceProbe.as_view())]
