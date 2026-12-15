"""SQL diagnostics (read-only).

SqlDiagnosticsMiddleware counts every SQL statement a request runs (with
connection.execute_wrapper) and prints each one to the application output.
GET /api/_diagnostics/last-request?maxQueries=N then reports the last request
outside /api/_diagnostics:

    {"method": "GET", "path": "/api/orders", "queries": 301, "maxQueries": 5, "withinBudget": false}
"""
import logging
import threading

from django.db import connection
from django.http import JsonResponse

sql_log = logging.getLogger("pracstack.sql")
log = logging.getLogger("pracstack.diagnostics")

_lock = threading.Lock()
_last = {"request": None}


class _StatementCounter:
    def __init__(self):
        self.queries = 0

    def __call__(self, execute, sql, params, many, context):
        self.queries += 1
        sql_log.info("SQL: %s", sql)
        return execute(sql, params, many, context)


class SqlDiagnosticsMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.path.startswith("/api/_diagnostics"):
            return self.get_response(request)
        counter = _StatementCounter()
        # The whole request, including serializing the response, runs inside the wrapper.
        with connection.execute_wrapper(counter):
            response = self.get_response(request)
        path = request.get_full_path()
        with _lock:
            _last["request"] = {"method": request.method, "path": path, "queries": counter.queries}
        log.info("%s %s ran %d SQL statement(s)", request.method, path, counter.queries)
        return response


def last_request(request):
    """GET /api/_diagnostics/last-request?maxQueries=N"""
    if request.method != "GET":
        return JsonResponse({"error": "Only GET is supported."}, status=405)
    with _lock:
        last = _last["request"]
    if last is None:
        return JsonResponse({"error": "No request has been recorded yet: call an endpoint first."}, status=404)
    raw = request.GET.get("maxQueries")
    budget = None
    if raw is not None:
        try:
            budget = int(raw)
        except ValueError:
            return JsonResponse({"error": "maxQueries must be a whole number."}, status=400)
    body = dict(last)
    body["maxQueries"] = budget
    body["withinBudget"] = None if budget is None else last["queries"] <= budget
    return JsonResponse(body)
