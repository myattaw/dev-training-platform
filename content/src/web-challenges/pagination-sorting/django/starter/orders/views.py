# BEGIN EDITABLE: imports
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Order
from .query_values import clean, whole_number
from .serializers import OrderSerializer
# END EDITABLE: imports

DEFAULT_PAGE = 1
DEFAULT_PAGE_SIZE = 10
MAX_PAGE_SIZE = 50
DEFAULT_SORT = "id"
DEFAULT_DIRECTION = "asc"
# API sort field (exact spelling and case) -> model field.
SORT_FIELDS = {"id": "id", "customer": "customer", "total": "total", "orderDate": "order_date"}


class OrderListView(APIView):
    def get(self, request):
        """GET /api/orders?page=&pageSize=&sort=&direction="""
        # BEGIN EDITABLE: get-page
        # TODO (tasks "Validate the parameters", "Sort with a stable tie-breaker",
        # "Take the page and compute the totals"): read request.query_params, answer
        # 400 {"errors": {parameter: [messages]}} for invalid ones, else the page.
        # For now: always the first ten orders by id, with placeholder totals.
        orders = Order.objects.order_by("id")
        return Response(
            {
                "items": OrderSerializer(orders[:DEFAULT_PAGE_SIZE], many=True).data,
                "page": 1,
                "pageSize": DEFAULT_PAGE_SIZE,
                "totalCount": orders.count(),
                "totalPages": 1,
            }
        )
        # END EDITABLE: get-page
