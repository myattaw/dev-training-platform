# BEGIN EDITABLE: imports
from django.db import IntegrityError
from rest_framework.response import Response
from rest_framework.views import APIView

from . import services
from .models import Payment
from .serializers import payment_json
# END EDITABLE: imports

# Keys longer than this are rejected (the column holds 255 characters).
MAX_KEY_LENGTH = 255


class PaymentListView(APIView):
    def post(self, request):
        """POST /api/payments"""
        idempotency_key = request.headers.get("Idempotency-Key")
        # BEGIN EDITABLE: require-key
        if not idempotency_key or not idempotency_key.strip() or len(idempotency_key) > MAX_KEY_LENGTH:
            return Response({"error": "An Idempotency-Key header (1-255 characters) is required."}, status=400)
        # END EDITABLE: require-key
        try:
            status, body = services.pay(idempotency_key, request.data)
        except IntegrityError:
            # A concurrent request inserted the same key first: the transaction was rolled back
            # (no charge, nothing stored). 409, as the IETF Idempotency-Key draft recommends.
            return Response({"error": "A request with this Idempotency-Key is already being processed."}, status=409)
        return Response(body, status=status)

    def get(self, request):
        """GET /api/payments?orderId=ORD-1001"""
        order_id = request.query_params.get("orderId")
        return Response([payment_json(p) for p in Payment.objects.filter(order_id=order_id)])


class PaymentDetailView(APIView):
    def get(self, request, pk):
        """GET /api/payments/<id>"""
        payment = Payment.objects.filter(pk=pk).first()
        if payment is None:
            return Response({"detail": "Not found."}, status=404)
        return Response(payment_json(payment))
