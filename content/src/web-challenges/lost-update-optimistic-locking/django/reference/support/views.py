# BEGIN EDITABLE: imports
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from . import services
from .etags import etag
from .models import Customer
from .results import Invalid, NotFound, PreconditionFailed, PreconditionRequired, Updated
from .serializers import CustomerSerializer
# END EDITABLE: imports


def not_found():
    return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)


class CustomerDetailView(APIView):
    # BEGIN EDITABLE: read
    def get(self, request, pk):
        """GET /api/customers/<id>"""
        customer = Customer.objects.filter(pk=pk).first()
        if customer is None:
            return not_found()
        return Response(CustomerSerializer(customer).data, headers={"ETag": etag(customer.version)})
    # END EDITABLE: read

    # BEGIN EDITABLE: update
    def put(self, request, pk):
        """PUT /api/customers/<id>"""
        result = services.update_customer(pk, request.headers.get("If-Match"), request.data)
        match result:
            case Updated(customer=customer):
                return Response(CustomerSerializer(customer).data, headers={"ETag": etag(customer.version)})
            case NotFound():
                return not_found()
            case PreconditionRequired():
                return Response(
                    {"message": "Send If-Match with the ETag of the customer you read."},
                    status=status.HTTP_428_PRECONDITION_REQUIRED,
                )
            case PreconditionFailed(current_version=current):
                return Response(
                    {"message": "The customer changed since you read it. Read it again."},
                    status=status.HTTP_412_PRECONDITION_FAILED,
                    headers={"ETag": etag(current)},
                )
            case Invalid(errors=errors):
                return Response({"errors": errors}, status=status.HTTP_400_BAD_REQUEST)
        return Response(status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    # END EDITABLE: update
