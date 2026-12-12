"""Workshops and seat bookings. These views already follow the contract: they
send the ETag and pass the If-Match header (or None) to the service."""
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from . import services
from .etags import etag
from .models import Workshop
from .results import Booked, Invalid, NotFound, PreconditionFailed, PreconditionRequired, SoldOut
from .serializers import WorkshopSerializer


def not_found():
    return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)


class WorkshopDetailView(APIView):
    def get(self, request, pk):
        """GET /api/workshops/<id>"""
        workshop = Workshop.objects.filter(pk=pk).first()
        if workshop is None:
            return not_found()
        return Response(WorkshopSerializer(workshop).data, headers={"ETag": etag(workshop.version)})


class WorkshopBookingsView(APIView):
    def post(self, request, pk):
        """POST /api/workshops/<id>/bookings"""
        result = services.book_seat(pk, request.headers.get("If-Match"), request.data)
        match result:
            case Booked(workshop=workshop):
                return Response(WorkshopSerializer(workshop).data, headers={"ETag": etag(workshop.version)})
            case NotFound():
                return not_found()
            case PreconditionRequired():
                return Response(
                    {"message": "Send If-Match with the ETag of the workshop you read."},
                    status=status.HTTP_428_PRECONDITION_REQUIRED,
                )
            case PreconditionFailed(current_version=current):
                return Response(
                    {"message": "The workshop changed since you read it. Read it again."},
                    status=status.HTTP_412_PRECONDITION_FAILED,
                    headers={"ETag": etag(current)},
                )
            case Invalid(errors=errors):
                return Response({"errors": errors}, status=status.HTTP_400_BAD_REQUEST)
            case SoldOut():
                return Response({"message": "No seats left."}, status=status.HTTP_409_CONFLICT)
        raise AssertionError(f"unexpected result {result!r}")
