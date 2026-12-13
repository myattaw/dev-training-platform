"""Read-only diagnostics (provided).

GET /api/_diagnostics/last-search returns the SQL text the previous search request sent:
{ "path", "q", "statements": [...], "searchTermInSql" }. searchTermInSql is true when
the letters and digits of q (at least three) appear in the text of a statement: the
search term was written into the SQL instead of being sent as a parameter.
"""
from rest_framework.response import Response
from rest_framework.views import APIView

from config.sql_capture import last_search, search_term_in_sql


class LastSearchView(APIView):
    def get(self, request):
        last = last_search()
        if last is None:
            return Response(
                {"error": "No search has been recorded yet: call GET /api/customers/search first."}, status=404
            )
        return Response({**last, "searchTermInSql": search_term_in_sql(last["q"], last["statements"])})
