"""Diagnostics (provided).

GET /api/_diagnostics/logs?correlationId=...   the captured log lines with that id, oldest first
GET /api/_diagnostics/logs?contains=...        the captured lines whose message contains the text
GET /api/_diagnostics/last-request             the last request (outside /api/_diagnostics/): its
    response's X-Correlation-Id, whether every log line it produced carries that id, and whether
    the correlation id context was clean when it was done
GET /api/_diagnostics/payment-calls/last       the last call the payment service received: the
    X-Correlation-Id header it got and the id the caller was logging under

RequestContextCheckMiddleware is the outermost middleware. It wraps yours and, when the request is
done, records what a reused worker thread would carry into the next request: a ContextVar that
still holds a correlation id means the next request served by that thread logs under the wrong id
until something overwrites it. (The sandbox's development server starts a new thread per request,
so you would never see that leak by chance; gunicorn and uWSGI threads are reused.)
"""
import logging
import threading

from rest_framework.response import Response
from rest_framework.views import APIView

from . import log_capture, payment_calls
from .request_context import HEADER, correlation_id

log = logging.getLogger("shop.diagnostics")

_lock = threading.Lock()
_last = {}


class RequestContextCheckMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.path.startswith("/api/_diagnostics/") or request.path.startswith("/payment-service/"):
            return self.get_response(request)
        first = log_capture.next_sequence()
        response = self.get_response(request)
        left = correlation_id.get()
        with _lock:
            _last.clear()
            _last.update(
                method=request.method,
                path=request.path,
                status=response.status_code,
                responseCorrelationId=response.get(HEADER),
                leftInContext=left,
                first=first,
                end=log_capture.next_sequence(),
            )
        if left is not None:
            log.warning(
                "The correlation id context still holds %s after %s %s returned: the next request served by "
                "this thread starts with it",
                left, request.method, request.path,
            )
        return response


class LogsView(APIView):
    def get(self, request):
        wanted_id = request.query_params.get("correlationId")
        contains = request.query_params.get("contains")
        if wanted_id is None and contains is None:
            return Response({"error": "give correlationId or contains"}, status=400)
        lines = log_capture.find(
            lambda line: (wanted_id is None or line["correlationId"] == wanted_id)
            and (contains is None or contains in line["message"])
        )
        return Response({
            "correlationId": wanted_id,
            "contains": contains,
            "count": len(lines),
            "allCorrelated": bool(lines) and all(line["correlationId"] is not None for line in lines),
            "lines": lines,
        })


class LastRequestView(APIView):
    def get(self, request):
        with _lock:
            last = dict(_last)
        if not last:
            return Response({"message": "No request has been recorded yet."}, status=404)
        lines = log_capture.find(lambda line: last["first"] <= line["sequence"] < last["end"])
        response_id = last["responseCorrelationId"]
        with_id = sum(1 for line in lines if response_id is not None and line["correlationId"] == response_id)
        return Response({
            "method": last["method"],
            "path": last["path"],
            "status": last["status"],
            "responseCorrelationId": response_id,
            "logLines": len(lines),
            "linesWithResponseId": with_id,
            "everyLineHasResponseId": response_id is not None and bool(lines) and with_id == len(lines),
            "correlationIdLeftInContext": last["leftInContext"],
            "contextClearedAfterRequest": last["leftInContext"] is None,
            "lines": lines,
        })


class LastPaymentCallView(APIView):
    def get(self, request):
        call = payment_calls.last()
        if call is None:
            return Response({"message": "The payment service has not been called yet."}, status=404)
        received = call["receivedCorrelationId"]
        return Response({**call, "propagated": received is not None and received == call["callerCorrelationId"]})
