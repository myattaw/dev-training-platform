"""Central error handling: Django REST Framework calls api_exception_handler
for every exception raised in a view (see REST_FRAMEWORK in config/settings.py).

Every error response must use the documented format; error_response (in
error_body.py) builds it. Returning None lets Django answer with its own 500 page.
"""
# BEGIN EDITABLE: imports
import logging

from django.http import Http404
from rest_framework import exceptions

from .error_body import error_response
from .errors import ConflictError, InvalidInputError, NotFoundError
# END EDITABLE: imports


# BEGIN EDITABLE: handler
logger = logging.getLogger(__name__)


def api_exception_handler(exc, context):
    if isinstance(exc, InvalidInputError):
        return error_response(400, "validation_failed", str(exc), exc.fields)
    if isinstance(exc, NotFoundError):
        return error_response(404, "not_found", str(exc))
    if isinstance(exc, ConflictError):
        return error_response(409, "conflict", str(exc))
    if isinstance(exc, exceptions.ParseError):
        # The parser's message quotes the JSON decoder's internals.
        return error_response(400, "validation_failed", "The request body could not be read.", {})
    if isinstance(exc, (Http404, exceptions.NotFound)):
        return error_response(404, "not_found", "No endpoint matches this request.")
    if isinstance(exc, exceptions.APIException) and exc.status_code < 500:
        # DRF's other client errors (unsupported method or media type, ...) keep their status.
        return error_response(exc.status_code, "validation_failed", "The request is not supported.", {})
    # The details stay in the server log; the client gets a generic message.
    view = context.get("view")
    logger.error("Unhandled exception in %s", type(view).__name__, exc_info=exc)
    return error_response(500, "internal", "An unexpected error occurred.")
# END EDITABLE: handler
