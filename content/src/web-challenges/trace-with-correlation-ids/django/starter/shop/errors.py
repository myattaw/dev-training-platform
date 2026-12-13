"""Error responses as RFC 9457 problem details (application/problem+json):
{"type", "title", "status", "detail", ...}. The customer's error page shows the reference
support needs to find the request in the logs."""

# BEGIN EDITABLE: imports
import logging

from rest_framework.response import Response
from rest_framework.views import exception_handler

from .request_context import correlation_id
# END EDITABLE: imports

log = logging.getLogger("checkout")


def problem(status, title, detail, **extra):
    """A problem details response; `extra` adds members such as reason="amount-over-limit"."""
    body = {"type": "about:blank", "title": title, "status": status, "detail": detail, **extra}
    # BEGIN EDITABLE: problem-correlation-id
    # TODO (task "Put the id in error responses").
    # END EDITABLE: problem-correlation-id
    return Response(body, status=status, content_type="application/problem+json")


def api_exception_handler(error, context):
    """DRF errors (malformed JSON, ...) as problem details too (settings.REST_FRAMEWORK)."""
    response = exception_handler(error, context)
    if response is None:
        return None
    log.warning("Checkout rejected: %s", error)
    title = "Invalid checkout request" if response.status_code == 400 else "Request failed"
    detail = "The body is not valid JSON." if response.status_code == 400 else str(error)
    return problem(response.status_code, title, detail)
