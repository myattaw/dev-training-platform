"""Read-only diagnostics of the processor sandbox (provided).

GET /api/_diagnostics/charges?orderId=ORD-1001 returns
{ "orderId", "count", "everyChargeReserved", "charges": [...] }: count is how
many times the card was charged for that order; everyChargeReserved is true
when the Idempotency-Key of every one of those charges was already stored in
the database when the card was charged.
"""
from rest_framework.response import Response
from rest_framework.views import APIView

from . import processor


class ChargesView(APIView):
    def get(self, request):
        order_id = request.query_params.get("orderId")
        charges = [c for c in processor.charges() if order_id is None or c["orderId"] == order_id]
        return Response(
            {
                "orderId": order_id,
                "count": len(charges),
                "everyChargeReserved": all(c["keyReserved"] for c in charges),
                "charges": charges,
            }
        )
