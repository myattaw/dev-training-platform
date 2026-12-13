"""The report endpoint (provided)."""
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from . import services
from .calculator import REGIONS, ReportUnavailable


def report_json(report):
    return {
        "region": report.region,
        "orders": report.orders,
        "totalSales": report.total_sales,
        "generatedAt": report.generated_at,
    }


def find_unavailable(error):
    """The ReportUnavailable behind an exception, also when it arrives wrapped (raise ... from)."""
    seen = set()
    while error is not None and id(error) not in seen:
        if isinstance(error, ReportUnavailable):
            return error
        seen.add(id(error))
        error = error.__cause__ or error.__context__
    return None


class ReportView(APIView):
    def get(self, request, region):
        code = region.strip().lower()
        if code not in REGIONS:
            return Response({"message": "Unknown region.", "region": code}, status=status.HTTP_404_NOT_FOUND)
        try:
            report = services.get_report(code)
        except Exception as e:  # noqa: BLE001 - 503 for an unavailable report, else re-raised (500)
            unavailable = find_unavailable(e)
            if unavailable is None:
                raise
            return Response({"message": str(unavailable)}, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        return Response(report_json(report))
