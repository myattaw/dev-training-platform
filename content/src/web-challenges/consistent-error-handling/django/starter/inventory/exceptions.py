"""Central error handling: Django REST Framework calls api_exception_handler
for every exception raised in a view (see REST_FRAMEWORK in config/settings.py).

Every error response must use the documented format; error_response (in
error_body.py) builds it. Returning None lets Django answer with its own 500 page.
"""
# BEGIN EDITABLE: imports
import traceback

from rest_framework.response import Response

from .error_body import error_response
from .errors import ConflictError, InvalidInputError, NotFoundError
# END EDITABLE: imports


# BEGIN EDITABLE: handler
def api_exception_handler(exc, context):
    # TODO (tasks): replace this debugging handler. It answers 500 for every error
    # and shows the exception's message, type and traceback to any client.
    return Response(
        {
            "error": str(exc),
            "exception": type(exc).__name__,
            "traceback": traceback.format_exception(exc),
        },
        status=500,
    )
# END EDITABLE: handler
