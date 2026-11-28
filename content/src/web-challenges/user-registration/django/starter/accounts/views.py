# BEGIN EDITABLE: imports
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import UserAccount
from .passwords import hash_password
from .serializers import RegisterRequestSerializer, RegistrationSerializer
# END EDITABLE: imports


class RegistrationListView(APIView):
    def post(self, request):
        """POST /api/registrations: register an account."""
        # BEGIN EDITABLE: register
        # TODO (tasks "Reject taken emails and store a hash", "Answer POST /api/registrations").
        return Response(status=status.HTTP_501_NOT_IMPLEMENTED)
        # END EDITABLE: register


class RegistrationDetailView(APIView):
    def get(self, request, pk):
        """GET /api/registrations/<id> (provided): one account, without its password hash."""
        account = UserAccount.objects.filter(pk=pk).first()
        if account is None:
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(RegistrationSerializer(account).data)
