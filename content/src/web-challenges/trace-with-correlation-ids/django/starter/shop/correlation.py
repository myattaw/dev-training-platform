"""Correlation ids: every request gets one, the caller's (when valid) or a new one."""

# BEGIN EDITABLE: imports
import logging
import uuid

from .request_context import HEADER, VALID, correlation_id
# END EDITABLE: imports


def resolve_correlation_id(incoming):
    """The id to use for a request whose X-Correlation-Id header is `incoming` (None when absent)."""
    # BEGIN EDITABLE: resolve-correlation-id
    # TODO (task "Accept or generate the id").
    return incoming
    # END EDITABLE: resolve-correlation-id


class CorrelationIdMiddleware:
    """Runs for every request, inside the provided RequestContextCheckMiddleware (see settings.MIDDLEWARE)."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        # BEGIN EDITABLE: correlation-middleware
        # TODO (tasks "Accept or generate the id" and "Put the id in every log line, then clean up").
        return self.get_response(request)
        # END EDITABLE: correlation-middleware


class CorrelationIdLogFilter(logging.Filter):
    """Runs for every log record of the application's loggers, before it is formatted and captured."""

    def filter(self, record):
        # BEGIN EDITABLE: correlation-log-filter
        # TODO (task "Put the id in every log line, then clean up"). The log format prints
        # record.correlation_id, so it must always be set.
        record.correlation_id = "-"
        return True
        # END EDITABLE: correlation-log-filter


def outgoing_headers():
    """Extra headers for every call this service makes to another service (the payment service)."""
    # BEGIN EDITABLE: propagate-correlation-header
    # TODO (task "Pass the id to the payment service").
    return {}
    # END EDITABLE: propagate-correlation-header
