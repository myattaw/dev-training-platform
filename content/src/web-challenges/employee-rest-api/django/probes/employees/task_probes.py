"""Test-only endpoints added by PracStack for task tests (not part of the
assignment): they run one piece of the project directly, so each task can be
checked before the views that use it are written."""

from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView

from .serializers import EmployeeSerializer


class ValidateProbe(APIView):
    def post(self, request):
        """EmployeeSerializer's validation, reported as {errors, data}."""
        serializer = EmployeeSerializer(data=request.data)
        valid = serializer.is_valid()
        return Response(
            {"errors": serializer.errors, "data": dict(serializer.validated_data) if valid else None}
        )


urlpatterns = [path("validate", ValidateProbe.as_view())]
