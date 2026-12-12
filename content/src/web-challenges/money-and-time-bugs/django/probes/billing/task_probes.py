"""Test-only endpoint added by PracStack for task tests (not part of the
assignment): it calls calculator.line_tax directly, so the line tax can be
checked before the invoice amounts are fixed."""

from decimal import Decimal

from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView

from .calculator import line_tax


class LineTaxProbe(APIView):
    def post(self, request):
        """line_tax(net, tax_rate), written with str()."""
        tax = line_tax(Decimal(request.data["net"]), Decimal(request.data["taxRate"]))
        return Response({"tax": str(tax)})


urlpatterns = [
    path("line-tax", LineTaxProbe.as_view()),
]
