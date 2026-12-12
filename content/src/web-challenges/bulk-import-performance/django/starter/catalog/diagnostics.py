"""SQL diagnostics (provided).

QueryCountMiddleware counts the SQL queries of every request (requests to
/api/_diagnostics/ are not measured) with ``connection.execute_wrapper`` and prints
each query and a summary line to the Output tab.

GET /api/_diagnostics/last-request?maxQueries=N reports the queries of the last
request and whether they stayed within N.
"""
import threading

from django.db import connection
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

_lock = threading.Lock()
_last = {}


class QueryCountMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.path.startswith("/api/_diagnostics/"):
            return self.get_response(request)
        count = 0

        def counting(execute, sql, params, many, context):
            nonlocal count
            count += 1
            text = " ".join(sql.split())
            print(f"[sql] {text[:150]}{' ...' if len(text) > 150 else ''}", flush=True)
            return execute(sql, params, many, context)

        with connection.execute_wrapper(counting):
            response = self.get_response(request)
        with _lock:
            _last.clear()
            _last.update(method=request.method, path=request.path, queries=count)
        print(f"[diagnostics] {request.method} {request.path}: {count} SQL queries", flush=True)
        return response


class LastRequestView(APIView):
    def get(self, request):
        with _lock:
            last = dict(_last)
        if not last:
            return Response({"message": "No request has been measured yet."}, status=status.HTTP_404_NOT_FOUND)
        budget = request.query_params.get("maxQueries")
        if budget is not None and budget.isdigit():
            last["maxQueries"] = int(budget)
            last["withinBudget"] = last["queries"] <= int(budget)
        return Response(last)
