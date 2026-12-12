"""Test-only endpoints added by PracStack for task tests (not part of the
assignment): they call update_customer directly, so the service can be checked
before the view passes the If-Match header to it."""

from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView

from .results import Invalid, NotFound, PreconditionFailed, PreconditionRequired, Updated
from .services import update_customer


class UpdateProbe(APIView):
    def put(self, request, pk):
        """update_customer(pk, If-Match or None, body), reported as {result, version?}."""
        match update_customer(pk, request.headers.get("If-Match"), request.data):
            case Updated(customer=customer):
                return Response({"result": "updated", "version": customer.version})
            case NotFound():
                return Response({"result": "not-found"})
            case PreconditionRequired():
                return Response({"result": "precondition-required"})
            case PreconditionFailed():
                return Response({"result": "precondition-failed"})
            case Invalid():
                return Response({"result": "invalid"})
        return Response({"result": "unknown"})


urlpatterns = [
    path("customers/<int:pk>", UpdateProbe.as_view()),
]
