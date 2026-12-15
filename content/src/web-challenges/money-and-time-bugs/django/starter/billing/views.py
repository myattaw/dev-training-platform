"""Invoices and quotes (provided): every amount goes through calculator.calculate and format_money."""
import re
from decimal import Decimal

from rest_framework.response import Response
from rest_framework.views import APIView

from .amounts import LineInput
from .calculator import calculate
from .models import Invoice
from .money import format_money

PRICE = re.compile(r"^\d{1,9}(\.\d{1,2})?$")
RATE = re.compile(r"^0(\.\d{1,4})?$")


def amounts_json(descriptions, inputs):
    amounts = calculate(inputs)
    lines = []
    for description, line_input, line in zip(descriptions, inputs, amounts.lines):
        lines.append(
            {
                "description": description,
                "quantity": line_input.quantity,
                "unitPrice": format_money(line_input.unit_price),
                "taxRate": f"{line_input.tax_rate:.4f}",
                "net": format_money(line.net),
                "tax": format_money(line.tax),
                "total": format_money(line.total),
            }
        )
    return {
        "lines": lines,
        "subtotal": format_money(amounts.subtotal),
        "taxTotal": format_money(amounts.tax_total),
        "total": format_money(amounts.total),
    }


class InvoiceDetailView(APIView):
    def get(self, request, pk):
        """GET /api/invoices/<id>"""
        invoice = Invoice.objects.prefetch_related("lines").filter(pk=pk).first()
        if invoice is None:
            return Response({"detail": "Not found."}, status=404)
        lines = list(invoice.lines.all())
        body = {"id": invoice.id, "number": invoice.number, "customer": invoice.customer, "currency": invoice.currency}
        body.update(
            amounts_json(
                [line.description for line in lines],
                [LineInput(line.quantity, line.unit_price, line.tax_rate) for line in lines],
            )
        )
        return Response(body)


class QuoteView(APIView):
    def post(self, request):
        """POST /api/invoices/quote"""
        lines = request.data.get("lines") if isinstance(request.data, dict) else None
        if not isinstance(lines, list) or not 1 <= len(lines) <= 100 or not all(valid_line(line) for line in lines):
            return Response(
                {
                    "errors": {
                        "lines": [
                            'A quote needs 1 to 100 lines, each with a quantity (1-100000), a unitPrice such as "19.99" and a taxRate such as "0.0825".'
                        ]
                    }
                },
                status=400,
            )
        descriptions = [str(line.get("description") or "") for line in lines]
        inputs = [LineInput(line["quantity"], Decimal(line["unitPrice"]), Decimal(line["taxRate"])) for line in lines]
        return Response(amounts_json(descriptions, inputs))


def valid_line(line):
    return (
        isinstance(line, dict)
        and type(line.get("quantity")) is int
        and 1 <= line["quantity"] <= 100000
        and isinstance(line.get("unitPrice"), str)
        and PRICE.match(line["unitPrice"]) is not None
        and isinstance(line.get("taxRate"), str)
        and RATE.match(line["taxRate"]) is not None
    )
