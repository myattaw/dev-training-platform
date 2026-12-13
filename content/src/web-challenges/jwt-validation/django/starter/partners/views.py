from rest_framework.response import Response
from rest_framework.views import APIView

ORDERS = [
    {"id": "PO-1001", "partner": "partner-acme", "item": "Espresso beans, 1 kg", "quantity": 40},
    {"id": "PO-1002", "partner": "partner-acme", "item": "Paper cups, 12 oz", "quantity": 2000},
    {"id": "PO-2001", "partner": "partner-globex", "item": "Oat milk, 1 l", "quantity": 300},
]


class HealthView(APIView):
    def get(self, request):
        """GET /api/health: public."""
        return Response({"status": "ok"})


class MeView(APIView):
    def get(self, request):
        """GET /api/me: who the token says the caller is."""
        claims = request.jwt_claims
        return Response({"subject": claims["sub"], "name": claims.get("name") or ""})


class OrdersView(APIView):
    def get(self, request):
        """GET /api/orders: the caller's purchase orders."""
        return Response([o for o in ORDERS if o["partner"] == request.jwt_claims["sub"]])
