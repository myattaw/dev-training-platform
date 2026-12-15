"""Release 1, still running during the rolling deploy (provided, read-only).

It is the code that is already in production: it knows only the `phone` column, uses plain
SQL, and cannot be changed by this release. Every request is printed to the Output tab.

GET  /api/_legacy/customers/<id>          {"id", "name", "phone"}
POST /api/_legacy/customers               {"name", "phone"} -> 201
PUT  /api/_legacy/customers/<id>/phone    {"phone"} -> 200

When a statement fails (for example because `phone` no longer exists), it answers 500 like the
release 1 instances did in INC-7310. After POST /api/_diagnostics/rollout/retire-legacy it
answers 410: its instances are gone.
"""
import logging

from django.db import DatabaseError, connection
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from . import rollout

log = logging.getLogger("customers.release_1")


def retired():
    return Response({"error": "release-1-retired"}, status=status.HTTP_410_GONE)


def crashed(error):
    message = str(error).splitlines()[0] if str(error) else type(error).__name__
    log.error("[release 1] 500: %s", message)
    return Response({"error": "release-1-crashed", "message": message}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


def blank(value):
    return not isinstance(value, str) or not value.strip() or len(value) > 100


def read(pk):
    with connection.cursor() as cursor:
        cursor.execute("SELECT id, name, phone FROM customers WHERE id = %s", [pk])
        row = cursor.fetchone()
    return None if row is None else {"id": row[0], "name": row[1], "phone": row[2]}


class LegacyCustomerCreateView(APIView):
    def post(self, request):
        if not rollout.legacy_running():
            return retired()
        data = request.data if isinstance(request.data, dict) else {}
        if blank(data.get("name")) or blank(data.get("phone")):
            return Response({"error": "invalid-request"}, status=status.HTTP_400_BAD_REQUEST)
        try:
            with connection.cursor() as cursor:
                cursor.execute("INSERT INTO customers (name, phone) VALUES (%s, %s)", [data["name"], data["phone"]])
                pk = cursor.lastrowid
        except DatabaseError as error:
            return crashed(error)
        log.info("[release 1] POST customer %s -> 201", pk)
        return Response({"id": pk, "name": data["name"], "phone": data["phone"]}, status=status.HTTP_201_CREATED)


class LegacyCustomerDetailView(APIView):
    def get(self, request, pk):
        if not rollout.legacy_running():
            return retired()
        try:
            customer = read(pk)
        except DatabaseError as error:
            return crashed(error)
        if customer is None:
            return Response({"error": "not-found"}, status=status.HTTP_404_NOT_FOUND)
        log.info("[release 1] GET customer %s -> 200", pk)
        return Response(customer)


class LegacyCustomerPhoneView(APIView):
    def put(self, request, pk):
        if not rollout.legacy_running():
            return retired()
        data = request.data if isinstance(request.data, dict) else {}
        if blank(data.get("phone")):
            return Response({"error": "invalid-request"}, status=status.HTTP_400_BAD_REQUEST)
        try:
            with connection.cursor() as cursor:
                cursor.execute("UPDATE customers SET phone = %s WHERE id = %s", [data["phone"], pk])
                changed = cursor.rowcount
            customer = read(pk) if changed else None
        except DatabaseError as error:
            return crashed(error)
        if customer is None:
            return Response({"error": "not-found"}, status=status.HTTP_404_NOT_FOUND)
        log.info("[release 1] PUT customer %s phone -> 200", pk)
        return Response(customer)
