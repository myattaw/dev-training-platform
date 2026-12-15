"""Test-only endpoints added by PracStack for task tests (not part of the
assignment): they call one piece directly, so each step can be checked on its own."""
from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView

from . import retry_policy
from .circuit_breaker import CircuitBreaker
from .clock import AdjustableClock
from .errors import InventoryError


class RetryableProbe(APIView):
    def post(self, request):
        """retry_policy.is_retryable for a failure with this status ("timeout" for a timeout)."""
        failure = request.query_params["failure"]
        timeout = failure == "timeout"
        error = InventoryError(0 if timeout else int(failure), timeout, "SKU-100", "probe")
        return Response({"failure": failure, "retryable": retry_policy.is_retryable(error)})


class BreakerWalkProbe(APIView):
    def post(self, request):
        """A fresh CircuitBreaker with its own clock, driven through a fixed sequence of calls."""
        clock = AdjustableClock()
        breaker = CircuitBreaker(clock)
        body = {}
        for _ in range(4):
            breaker.on_failure()
        body["afterFourFailures"] = breaker.state()
        body["allowedAfterFourFailures"] = breaker.allow_request()
        breaker.on_failure()
        body["afterFiveFailures"] = breaker.state()
        body["allowedWhileOpen"] = breaker.allow_request()
        body["retryAfterSeconds"] = breaker.retry_after_seconds()
        clock.advance_ms(10_000)
        body["retryAfterSecondsLater"] = breaker.retry_after_seconds()
        clock.advance_ms(21_000)
        body["trialAllowed"] = breaker.allow_request()
        body["secondTrialAllowed"] = breaker.allow_request()
        breaker.on_failure()
        body["afterFailedTrial"] = breaker.state()
        body["allowedAfterFailedTrial"] = breaker.allow_request()
        clock.advance_ms(31_000)
        body["trialAllowedAgain"] = breaker.allow_request()
        breaker.on_success()
        body["afterSuccessfulTrial"] = breaker.state()
        body["allowedAfterClosing"] = breaker.allow_request()
        return Response(body)


urlpatterns = [
    path("retryable", RetryableProbe.as_view()),
    path("breaker-walk", BreakerWalkProbe.as_view()),
]
