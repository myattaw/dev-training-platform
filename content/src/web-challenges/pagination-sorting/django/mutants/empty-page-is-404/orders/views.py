# BEGIN EDITABLE: imports
from django.core.paginator import EmptyPage, Paginator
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
        params = request.query_params
        errors = {}

        def number(name, default, maximum=None):
            text = clean(params.get(name))
            if text is None:
                return default
            value = whole_number(text)
            if value is None or value < 1 or (maximum is not None and value > maximum):
                if maximum is None:
                    errors[name] = [f"{name} must be a whole number of at least 1."]
                else:
                    errors[name] = [f"{name} must be a whole number from 1 to {maximum}."]
                return default
            return value

        page = number("page", DEFAULT_PAGE)
        page_size = number("pageSize", DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE)
        sort = clean(params.get("sort")) or DEFAULT_SORT
        if sort not in SORT_FIELDS:
            errors["sort"] = [f"sort must be one of: {', '.join(SORT_FIELDS)}."]
        direction = clean(params.get("direction")) or DEFAULT_DIRECTION
        if direction not in ("asc", "desc"):
            errors["direction"] = ["direction must be asc or desc."]
        if errors:
            return Response({"errors": errors}, status=status.HTTP_400_BAD_REQUEST)

        field = SORT_FIELDS[sort]
        ordering = f"-{field}" if direction == "desc" else field
        orders = Order.objects.order_by(ordering, "id")
        total_count = orders.count()
        paginator = Paginator(orders, page_size)
        try:
            items = paginator.page(page).object_list
        except EmptyPage:
            return Response({"detail": "Page not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(
            {
                "items": OrderSerializer(items, many=True).data,
                "page": page,
                "pageSize": page_size,
                "totalCount": total_count,
                "totalPages": (total_count + page_size - 1) // page_size,
            }
        )
        # END EDITABLE: get-page
