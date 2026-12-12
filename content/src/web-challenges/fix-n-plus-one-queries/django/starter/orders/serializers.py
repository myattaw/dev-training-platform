# BEGIN EDITABLE: imports
from django.db.models import F, Sum
from rest_framework import serializers

from .models import Customer, OrderLine, SalesOrder
# END EDITABLE: imports


class CustomerRefSerializer(serializers.ModelSerializer):
    class Meta:
        model = Customer
        fields = ["id", "name", "tier"]


class OrderLineSerializer(serializers.ModelSerializer):
    productName = serializers.CharField(source="product_name")
    unitPriceCents = serializers.IntegerField(source="unit_price_cents")

    class Meta:
        model = OrderLine
        fields = ["id", "sku", "productName", "quantity", "unitPriceCents"]


class HistoryOrderSerializer(serializers.ModelSerializer):
    """An order in a customer's history. `lines` reads order.lines.all()."""

    placedOn = serializers.DateField(source="placed_on")
    lines = OrderLineSerializer(many=True, read_only=True)
    totalCents = serializers.SerializerMethodField()

    class Meta:
        model = SalesOrder
        fields = ["id", "number", "status", "placedOn", "lines", "totalCents"]

    # BEGIN EDITABLE: totals
    def get_totalCents(self, order):
        """The order total in cents: quantity x unit price, summed over its lines (0 for a draft)."""
        result = order.lines.aggregate(total=Sum(F("quantity") * F("unit_price_cents")))
        return result["total"] or 0
    # END EDITABLE: totals


class DashboardOrderSerializer(HistoryOrderSerializer):
    """An order on the dashboard: with its customer (order.customer)."""

    customer = CustomerRefSerializer(read_only=True)

    class Meta(HistoryOrderSerializer.Meta):
        fields = ["id", "number", "status", "placedOn", "customer", "lines", "totalCents"]
