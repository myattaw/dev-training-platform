"""Prints every SQL statement a request runs to the application output (the Output tab)."""
from django.db import connection


def _log(execute, sql, params, many, context):
    print(f"SQL: {sql} {list(params) if params and not many else ''}".rstrip(), flush=True)
    return execute(sql, params, many, context)


class SqlLogMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        with connection.execute_wrapper(_log):
            return self.get_response(request)
