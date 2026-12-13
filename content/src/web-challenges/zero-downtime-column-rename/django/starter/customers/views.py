"""Release 2's customer API (provided, read-only). The data access is yours: store.py.

GET  /api/customers/<id>                200 {"id", "name", "phoneNumber"} or 404
POST /api/customers                     {"name", "phoneNumber"} -> 201 with Location, or 400
PUT  /api/customers/<id>/phone-number   {"phoneNumber"} -> 200 with the customer, 404 or 400
"""
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from . import store


def invalid(value, max_length):
    return not isinstance(value, str) or not value.strip() or len(value.strip()) > max_length


def body(request):
    return request.data if isinstance(request.data, dict) else {}


class CustomerCreateView(APIView):
    def post(self, request):
        data = body(request)
        if invalid(data.get("name"), 100) or invalid(data.get("phoneNumber"), 30):
            return Response({"error": "invalid-request"}, status=status.HTTP_400_BAD_REQUEST)
        customer = store.create_customer(data["name"].strip(), data["phoneNumber"].strip())
        return Response(customer, status=status.HTTP_201_CREATED, headers={"Location": f"/api/customers/{customer['id']}"})


class CustomerDetailView(APIView):
    def get(self, request, pk):
        customer = store.find_customer(pk)
        if customer is None:
            return Response({"error": "not-found"}, status=status.HTTP_404_NOT_FOUND)
        return Response(customer)


class CustomerPhoneNumberView(APIView):
    def put(self, request, pk):
        data = body(request)
        if invalid(data.get("phoneNumber"), 30):
            return Response({"error": "invalid-request"}, status=status.HTTP_400_BAD_REQUEST)
        if not store.update_phone_number(pk, data["phoneNumber"].strip()):
            return Response({"error": "not-found"}, status=status.HTTP_404_NOT_FOUND)
        return Response(store.find_customer(pk))
