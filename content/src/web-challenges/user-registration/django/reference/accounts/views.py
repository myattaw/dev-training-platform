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
        serializer = RegisterRequestSerializer(data=request.data)
        if not serializer.is_valid():
            return Response({"errors": serializer.errors}, status=status.HTTP_400_BAD_REQUEST)
        data = serializer.validated_data
        if UserAccount.objects.filter(email__iexact=data["email"]).exists():
            return Response(
                {"errors": {"email": ["This email address is already registered."]}},
                status=status.HTTP_409_CONFLICT,
            )
        account = UserAccount.objects.create(
            email=data["email"],
            display_name=data["display_name"],
            password_hash=hash_password(data["password"]),
        )
        return Response(
            RegistrationSerializer(account).data,
            status=status.HTTP_201_CREATED,
            headers={"Location": f"/api/registrations/{account.pk}"},
        )
        # END EDITABLE: register


class RegistrationDetailView(APIView):
    def get(self, request, pk):
        """GET /api/registrations/<id> (provided): one account, without its password hash."""
        account = UserAccount.objects.filter(pk=pk).first()
        if account is None:
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(RegistrationSerializer(account).data)
