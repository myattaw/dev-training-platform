from rest_framework.response import Response
from rest_framework.views import APIView

from .errors import InvalidSearch
from .models import Customer
from .search import search_customers
from .serializers import customer_json

# Longer search terms are rejected with 400.
MAX_QUERY_LENGTH = 100


class CustomerListView(APIView):
    def get(self, request):
        """GET /api/customers: every customer, by id."""
        rows = Customer.objects.order_by("id").values_list("id", "name", "city", "email", "signed_up")
        return Response([customer_json(row) for row in rows])


class CustomerSearchView(APIView):
    def get(self, request):
        """GET /api/customers/search?q=harbor&sort=name&dir=asc"""
        q = request.query_params.get("q", "")
        sort = request.query_params.get("sort", "name")
        direction = request.query_params.get("dir", "asc")
        try:
            if len(q) > MAX_QUERY_LENGTH:
                raise InvalidSearch(f"q must be at most {MAX_QUERY_LENGTH} characters.")
            return Response(search_customers(q, sort, direction))
        except InvalidSearch as e:
            return Response({"error": str(e)}, status=400)
