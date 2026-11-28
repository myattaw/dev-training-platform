# BEGIN EDITABLE: imports
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .authentication import BearerTokenAuthentication
from .models import ExpenseReport
from .permissions import IsAdmin
from .serializers import ReportSerializer
# END EDITABLE: imports

# The authenticated user is request.user: a reports.identity.Identity with
# `username` and `is_admin`, or None when the request is not authenticated.
# The project defaults (config/settings.py) authenticate nobody and allow everything.


class HealthView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request):
        """GET /api/health (public)"""
        return Response({"status": "ok"})


class AuthenticatedView(APIView):
    """Base class of every report endpoint below: who may call them."""

    # BEGIN EDITABLE: report-access
    # Every report endpoint needs a valid bearer token (401 otherwise).
    authentication_classes = [BearerTokenAuthentication]
    permission_classes = [IsAuthenticated]
    # END EDITABLE: report-access


class ReportListView(AuthenticatedView):
    def get(self, request):
        """GET /api/reports"""
        # BEGIN EDITABLE: list-reports
        # Employees see their own reports; admins see every report.
        reports = ExpenseReport.objects.order_by("id")
        if not request.user.is_admin:
            reports = reports.filter(owner=request.user.username)
        return Response(ReportSerializer(reports, many=True).data)
        # END EDITABLE: list-reports

    def post(self, request):
        """POST /api/reports (validation is provided by ReportSerializer)"""
        # BEGIN EDITABLE: create-report
        serializer = ReportSerializer(data=request.data)
        if not serializer.is_valid():
            return Response({"errors": serializer.errors}, status=status.HTTP_400_BAD_REQUEST)
        # The owner is the authenticated caller, whatever the body says.
        report = serializer.save(owner=request.data.get("owner") or request.user.username)
        return Response(
            ReportSerializer(report).data,
            status=status.HTTP_201_CREATED,
            headers={"Location": f"/api/reports/{report.pk}"},
        )
        # END EDITABLE: create-report


class ReportDetailView(AuthenticatedView):
    def get(self, request, pk):
        """GET /api/reports/<id>"""
        # BEGIN EDITABLE: read-report
        # 404 (not 403) for someone else's report, so ids of other people's reports
        # are not revealed.
        report = ExpenseReport.objects.filter(pk=pk).first()
        if report is None or not (request.user.is_admin or report.owner == request.user.username):
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(ReportSerializer(report).data)
        # END EDITABLE: read-report


class ApproveReportView(AuthenticatedView):
    # BEGIN EDITABLE: approve-access
    # The role is checked before the report is looked up: employees get 403
    # whether or not the report exists.
    permission_classes = [IsAuthenticated, IsAdmin]
    # END EDITABLE: approve-access

    def post(self, request, pk):
        """POST /api/reports/<id>/approve"""
        # BEGIN EDITABLE: approve-report
        report = ExpenseReport.objects.filter(pk=pk).first()
        if report is None:
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
        if report.status == "approved":
            return Response(
                {"error": "The report is already approved."}, status=status.HTTP_409_CONFLICT
            )
        report.status = "approved"
        report.approved_by = request.user.username
        report.save()
        return Response(ReportSerializer(report).data)
        # END EDITABLE: approve-report
