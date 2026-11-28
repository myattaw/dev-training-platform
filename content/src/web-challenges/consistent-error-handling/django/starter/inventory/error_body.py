"""Builds error responses in the documented format, provided by PracStack (you do not write it).

{"error": {"code": "...", "message": "..."}}, plus "fields" when you pass them
(validation_failed only; pass {} for an empty object). You decide the status,
the code and the message; this only builds the response.
"""
from rest_framework.response import Response


def error_response(status, code, message, fields=None):
    """A DRF Response with the documented error body and the given status code."""
    error = {"code": code, "message": message}
    if fields is not None:
        error["fields"] = fields
    return Response({"error": error}, status=status)
