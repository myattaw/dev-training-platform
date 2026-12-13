"""Read-only diagnostics: prints every SQL statement a request runs to the Output tab,
and records the SQL text of each GET /api/customers/search for
GET /api/_diagnostics/last-search. It changes nothing about how SQL runs."""
import re

from django.db import connection

SEARCH_PATH = "/api/customers/search"
_last_search = None


def last_search():
    return _last_search


def _letters_and_digits(text):
    return re.sub(r"[^a-z0-9]", "", (text or "").lower())


def search_term_in_sql(q, statements):
    """True when the letters and digits of q (at least three) appear in the text of a statement."""
    term = _letters_and_digits(q)
    return len(term) >= 3 and any(term in _letters_and_digits(sql) for sql in statements)


class SqlCaptureMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        statements = []

        def capture(execute, sql, params, many, context):
            print(f"SQL: {sql} {list(params) if params and not many else ''}".rstrip(), flush=True)
            statements.append(sql)
            return execute(sql, params, many, context)

        try:
            with connection.execute_wrapper(capture):
                return self.get_response(request)
        finally:
            if request.path == SEARCH_PATH:
                global _last_search
                query = request.META.get("QUERY_STRING", "")
                _last_search = {
                    "path": request.path + (f"?{query}" if query else ""),
                    "q": request.GET.get("q"),
                    "statements": statements,
                }
