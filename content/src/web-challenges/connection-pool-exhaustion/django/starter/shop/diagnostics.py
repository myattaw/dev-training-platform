"""Diagnostics (provided).

- Every payment gateway call records whether the calling thread had a database
  transaction open (``connection.in_atomic_block``); it is printed to the Output tab.
- GET /api/_diagnostics/gateway-calls: the gateway calls of the last request
  (requests to /api/_diagnostics/ are not measured) and whether the database was
  left alone during them.
- POST /api/_diagnostics/load-test?checkouts=4: runs that many checkouts of the Load
  Test Widget (product 9, quantity 1, an approved card) at the same time, through
  services.checkout, like simultaneous customers, and reports how many succeeded.
"""
import threading

from django.db import connection
from rest_framework.response import Response
from rest_framework.views import APIView

LOAD_TEST_PRODUCT_ID = 9

_lock = threading.Lock()
_all_calls = []
_current = threading.local()
_last = {}


def record_gateway_call(order_id, amount):
    inside = connection.in_atomic_block
    call = {"orderId": order_id, "insideTransaction": inside}
    with _lock:
        _all_calls.append(call)
    calls = getattr(_current, "calls", None)
    if calls is not None:
        calls.append(call)
    print(f"[gateway] charge order {order_id} ({amount}): transaction open: {'YES' if inside else 'no'}", flush=True)


class GatewayCallsMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.path.startswith("/api/_diagnostics/"):
            return self.get_response(request)
        _current.calls = []
        try:
            return self.get_response(request)
        finally:
            with _lock:
                _last.clear()
                _last.update(method=request.method, path=request.path, calls=list(_current.calls))
            _current.calls = None


class GatewayCallsView(APIView):
    def get(self, request):
        with _lock:
            last = dict(_last)
        if not last:
            return Response({"message": "No request has been measured yet."}, status=404)
        inside = sum(1 for c in last["calls"] if c["insideTransaction"])
        return Response({
            "method": last["method"],
            "path": last["path"],
            "gatewayCalls": len(last["calls"]),
            "callsInsideTransaction": inside,
            "safe": inside == 0,
        })


class LoadTestView(APIView):
    def post(self, request):
        from . import services

        raw = request.query_params.get("checkouts", "4")
        n = max(1, min(8, int(raw) if raw.isdigit() else 4))
        with _lock:
            before = len(_all_calls)
        start = threading.Barrier(n)
        errors = [None] * n

        def customer(i):
            try:
                start.wait()
                services.checkout(LOAD_TEST_PRODUCT_ID, 1, "tok_visa")
            except Exception as e:  # noqa: BLE001 - reported to the caller
                errors[i] = f"{type(e).__name__}: {e}"
            finally:
                connection.close()

        threads = [threading.Thread(target=customer, args=(i,)) for i in range(n)]
        for t in threads:
            t.start()
        for t in threads:
            t.join()
        with _lock:
            made = _all_calls[before:]
        failed = [e for e in errors if e]
        return Response({
            "checkouts": n,
            "succeeded": n - len(failed),
            "failed": len(failed),
            "errors": sorted(set(failed)),
            "gatewayCalls": len(made),
            "callsInsideTransaction": sum(1 for c in made if c["insideTransaction"]),
            "allSucceeded": not failed,
        })
