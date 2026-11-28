# BEGIN EDITABLE: imports
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import ExpenseReport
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
    # TODO (task "Require a token on every report endpoint"): set the classes.
    authentication_classes = []
    permission_classes = [AllowAny]
    # END EDITABLE: report-access


class ReportListView(AuthenticatedView):
    def get(self, request):
        """GET /api/reports"""
        # BEGIN EDITABLE: list-reports
        # TODO (task "List only the reports the caller may see").
        reports = ExpenseReport.objects.order_by("id")
        return Response(ReportSerializer(reports, many=True).data)
        # END EDITABLE: list-reports

    def post(self, request):
        """POST /api/reports (validation is provided by ReportSerializer)"""
        # BEGIN EDITABLE: create-report
        # TODO (task "Own new reports by the caller"): the owner is the caller, never the body.
        serializer = ReportSerializer(data=request.data)
        if not serializer.is_valid():
            return Response({"errors": serializer.errors}, status=status.HTTP_400_BAD_REQUEST)
        report = serializer.save(owner=request.data.get("owner") or "unknown")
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
        # TODO (task "Hide other people's reports"): owner or admin only; anyone else gets 404.
        report = ExpenseReport.objects.filter(pk=pk).first()
        if report is None:
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(ReportSerializer(report).data)
        # END EDITABLE: read-report


class ApproveReportView(AuthenticatedView):
    # BEGIN EDITABLE: approve-access
    # TODO (task "Let only admins approve"): admins only (403 for everyone else).
    # END EDITABLE: approve-access

    def post(self, request, pk):
        """POST /api/reports/<id>/approve"""
        # BEGIN EDITABLE: approve-report
        # TODO (task "Record who approved"): approved_by is the caller's username.
        report = ExpenseReport.objects.filter(pk=pk).first()
        if report is None:
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
        if report.status == "approved":
            return Response(
                {"error": "The report is already approved."}, status=status.HTTP_409_CONFLICT
            )
        report.status = "approved"
        report.approved_by = "unknown"
        report.save()
        return Response(ReportSerializer(report).data)
        # END EDITABLE: approve-report
