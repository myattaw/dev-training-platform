"""Central error handling: Django REST Framework calls api_exception_handler
for every exception raised in a view (see REST_FRAMEWORK in config/settings.py).

Every error response must use the documented format; error_response (in
error_body.py) builds it. Returning None lets Django answer with its own 500 page.
"""
# BEGIN EDITABLE: imports
import logging

from django.http import Http404
from rest_framework import exceptions
from rest_framework.views import exception_handler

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
    response = exception_handler(exc, context)  # DRF default for its own errors
    if response is not None:
        return response
    # The details stay in the server log; the client gets a generic message.
    view = context.get("view")
    logger.error("Unhandled exception in %s", type(view).__name__, exc_info=exc)
    return error_response(500, "internal", "An unexpected error occurred.")
# END EDITABLE: handler
