from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from . import services
from .models import Customer
from .serializers import CustomerRefSerializer, DashboardOrderSerializer, HistoryOrderSerializer


class DashboardView(APIView):
    def get(self, request):
        """GET /api/orders: every order with its customer and lines, ordered by id."""
        orders = services.dashboard_orders()
        return Response(DashboardOrderSerializer(orders, many=True).data)


class CustomerOrdersView(APIView):
    def get(self, request, pk):
        """GET /api/customers/<id>/orders: a customer and their orders with lines, or 404."""
        customer = Customer.objects.filter(pk=pk).first()
        if customer is None:
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
        orders = services.customer_orders(customer)
        return Response(
            {
                "customer": CustomerRefSerializer(customer).data,
                "orders": HistoryOrderSerializer(orders, many=True).data,
            }
        )
