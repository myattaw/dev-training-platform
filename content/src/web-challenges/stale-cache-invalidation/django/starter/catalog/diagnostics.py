"""Diagnostics (provided).

- Every request's cache operations are recorded (requests to /api/_diagnostics/
  are not measured). A request that sends ``X-Simulate-Concurrent-Reader: true``
  switches on the concurrent storefront reader (see catalog/cache.py).
- GET /api/_diagnostics/cache/last-request: the cache operations of the last
  request (hits, misses, evictions, concurrent reads).
- GET /api/_diagnostics/cache: the cached keys and the clock.
- POST /api/_diagnostics/clock/advance?minutes=61: moves the cache's clock.
"""
import threading

from rest_framework.response import Response
from rest_framework.views import APIView

from . import cache

CONCURRENT_READER_HEADER = "X-Simulate-Concurrent-Reader"

_lock = threading.Lock()
_last = {}


class CacheActivityMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.path.startswith("/api/_diagnostics/"):
            return self.get_response(request)
        cache.start_request(request.headers.get(CONCURRENT_READER_HEADER, "").lower() == "true")
        try:
            return self.get_response(request)
        finally:
            events = cache.finish_request()
            with _lock:
                _last.clear()
                _last.update(method=request.method, path=request.path, events=events)


class LastRequestView(APIView):
    def get(self, request):
        with _lock:
            last = dict(_last)
        if not last:
            return Response({"message": "No request has been measured yet."}, status=404)

        def count(kind):
            return sum(1 for e in last["events"] if e["kind"] == kind)

        return Response({
            "method": last["method"],
            "path": last["path"],
            "hits": count("HIT"),
            "misses": count("MISS"),
            "evictions": count("EVICT"),
            "concurrentReads": count("CONCURRENT_READ"),
            "servedFromCache": count("HIT") > 0 and count("MISS") == 0,
            "operations": last["events"],
        })


class CacheView(APIView):
    def get(self, request):
        return Response({
            "clock": cache.now().isoformat().replace("+00:00", "Z"),
            "timeToLiveMinutes": int(cache.TIME_TO_LIVE.total_seconds() // 60),
            "keys": cache.cached_keys(),
        })


class ClockAdvanceView(APIView):
    def post(self, request):
        raw = request.query_params.get("minutes", "61")
        minutes = max(1, min(24 * 60, int(raw) if raw.isdigit() else 61))
        return Response({"clock": cache.advance(minutes).isoformat().replace("+00:00", "Z")})
