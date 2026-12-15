from decimal import Decimal

from rest_framework import serializers


class PaymentRequestSerializer(serializers.Serializer):
    """The body of POST /api/payments: orderId (1-50 characters), amount (a positive
    decimal string with exactly two decimals, e.g. "25.00"), currency (three capital
    letters) and cardToken (1-100 characters) are required."""

    orderId = serializers.CharField(max_length=50)
    amount = serializers.RegexField(r"^\d{1,8}\.\d{2}$")
    currency = serializers.RegexField(r"^[A-Z]{3}$")
    cardToken = serializers.CharField(max_length=100)

    def validate_amount(self, value):
        if Decimal(value) <= 0:
            raise serializers.ValidationError("amount must be positive.")
        return value


def payment_json(payment):
    """A payment as JSON: amount is a string with two decimals, e.g. "25.00"."""
    return {
        "id": payment.id,
        "orderId": payment.order_id,
        "amount": f"{payment.amount:.2f}",
        "currency": payment.currency,
        "status": payment.status,
        "processorReference": payment.processor_reference,
        "declineReason": payment.decline_reason,
    }
