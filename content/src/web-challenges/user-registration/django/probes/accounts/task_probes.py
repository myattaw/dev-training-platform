"""Test-only endpoints added by PracStack for task tests (not part of the
assignment): they run one piece of the project directly, so each task can be
checked before the view that uses it is written."""

from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView

from .serializers import RegisterRequestSerializer, password_errors


class PasswordErrorsProbe(APIView):
    def post(self, request):
        """password_errors(password, local_part) with the values as given."""
        errors = password_errors(request.data.get("password", ""), request.data.get("localPart"))
        return Response({"errors": list(errors or [])})


class ValidateProbe(APIView):
    def post(self, request):
        """RegisterRequestSerializer's validation, reported as {errors, data} (never the password)."""
        serializer = RegisterRequestSerializer(data=request.data)
        if not serializer.is_valid():
            return Response({"errors": serializer.errors, "data": None})
        data = dict(serializer.validated_data)
        return Response(
            {"errors": {}, "data": {k: v for k, v in data.items() if k in ("email", "display_name")}}
        )


urlpatterns = [
    path("password-errors", PasswordErrorsProbe.as_view()),
    path("validate", ValidateProbe.as_view()),
]
