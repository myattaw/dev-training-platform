# BEGIN EDITABLE: imports
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Account
from .serializers import AccountSerializer, AdminAccountUpdateSerializer
# END EDITABLE: imports


class MyAccountView(APIView):
    def get(self, request):
        """GET /api/account: the signed-in user's account (request.user is their Account)."""
        return Response(AccountSerializer(request.user).data)

    def patch(self, request):
        """PATCH /api/account: the signed-in user changes their profile."""
        # BEGIN EDITABLE: profile-patch-view
        # Partial update: writes the fields present in the body.
        serializer = AccountSerializer(request.user, data=request.data, partial=True)
        if not serializer.is_valid():
            return Response({"errors": serializer.errors}, status=400)
        serializer.save()
        # END EDITABLE: profile-patch-view
        return Response(AccountSerializer(request.user).data)


class AdminAccountView(APIView):
    def get(self, request, account_id):
        """GET /api/admin/accounts/<id>: any account (administrators only)."""
        if not request.user.is_admin:
            raise PermissionDenied("Only administrators can do this.")
        account = Account.objects.filter(pk=account_id).first()
        if account is None:
            raise NotFound("Account not found.")
        return Response(AccountSerializer(account).data)

    def patch(self, request, account_id):
        """PATCH /api/admin/accounts/<id>: an administrator changes a role or a credit limit."""
        # BEGIN EDITABLE: admin-patch-view
        # TODO (task "Add the admin-only endpoint"): administrators change role and creditLimitCents.
        return Response({"detail": "Not implemented yet."}, status=501)
        # END EDITABLE: admin-patch-view
