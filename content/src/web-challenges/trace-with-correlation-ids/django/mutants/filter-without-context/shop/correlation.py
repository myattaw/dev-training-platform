"""Correlation ids: every request gets one, the caller's (when valid) or a new one."""

# BEGIN EDITABLE: imports
import logging
import uuid

from .request_context import HEADER, VALID, correlation_id
# END EDITABLE: imports


def resolve_correlation_id(incoming):
    """The id to use for a request whose X-Correlation-Id header is `incoming` (None when absent)."""
    # BEGIN EDITABLE: resolve-correlation-id
    # fullmatch tests the whole value; match/search would accept a value that merely starts with
    # (or contains) 8 valid characters.
    if incoming is not None and VALID.fullmatch(incoming):
        return incoming
    return str(uuid.uuid4())
    # END EDITABLE: resolve-correlation-id


class CorrelationIdMiddleware:
    """Runs for every request, inside the provided RequestContextCheckMiddleware (see settings.MIDDLEWARE)."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        # BEGIN EDITABLE: correlation-middleware
        cid = resolve_correlation_id(request.headers.get(HEADER))
        token = correlation_id.set(cid)
        try:
            response = self.get_response(request)
        finally:
            # Worker threads are reused: never leave the id behind.
            correlation_id.reset(token)
        response[HEADER] = cid
        return response
        # END EDITABLE: correlation-middleware


class CorrelationIdLogFilter(logging.Filter):
    """Runs for every log record of the application's loggers, before it is formatted and captured."""

    def filter(self, record):
        # BEGIN EDITABLE: correlation-log-filter
        record.correlation_id = getattr(record, "correlation_id", "-")
        return True
        # END EDITABLE: correlation-log-filter


def outgoing_headers():
    """Extra headers for every call this service makes to another service (the payment service)."""
    # BEGIN EDITABLE: propagate-correlation-header
    cid = correlation_id.get()
    return {HEADER: cid} if cid else {}
    # END EDITABLE: propagate-correlation-header
