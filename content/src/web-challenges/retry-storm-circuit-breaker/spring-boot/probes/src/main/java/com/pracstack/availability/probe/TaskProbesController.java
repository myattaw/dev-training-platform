package com.pracstack.availability.probe;

import com.pracstack.availability.inventory.InventoryException;
import com.pracstack.availability.resilience.AdjustableClock;
import com.pracstack.availability.resilience.CircuitBreaker;
import com.pracstack.availability.resilience.RetryPolicy;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Test-only endpoints added by PracStack for task tests (not part of the
 * assignment): they call one piece directly, so each step can be checked on its own.
 */
@RestController
public class TaskProbesController {
    private final RetryPolicy policy;

    public TaskProbesController(RetryPolicy policy) {
        this.policy = policy;
    }

    /** RetryPolicy.isRetryable for a failure with this status ("timeout" for a timeout). */
    @PostMapping("/__probe/retryable")
    public Map<String, Object> retryable(@RequestParam String failure) {
        boolean timeout = failure.equals("timeout");
        InventoryException e = new InventoryException(timeout ? 0 : Integer.parseInt(failure), timeout, "SKU-100", "probe");
        return Map.of("failure", failure, "retryable", policy.isRetryable(e));
    }

    /** A fresh CircuitBreaker with its own clock, driven through a fixed sequence of calls. */
    @PostMapping("/__probe/breaker-walk")
    public Map<String, Object> breakerWalk() {
        AdjustableClock clock = new AdjustableClock();
        CircuitBreaker breaker = new CircuitBreaker(clock);
        Map<String, Object> body = new LinkedHashMap<>();
        for (int i = 0; i < 4; i++) breaker.onFailure();
        body.put("afterFourFailures", breaker.state().name());
        body.put("allowedAfterFourFailures", breaker.allowRequest());
        breaker.onFailure();
        body.put("afterFiveFailures", breaker.state().name());
        body.put("allowedWhileOpen", breaker.allowRequest());
        body.put("retryAfterSeconds", breaker.retryAfterSeconds());
        clock.advance(Duration.ofSeconds(10));
        body.put("retryAfterSecondsLater", breaker.retryAfterSeconds());
        clock.advance(Duration.ofSeconds(21));
        body.put("trialAllowed", breaker.allowRequest());
        body.put("secondTrialAllowed", breaker.allowRequest());
        breaker.onFailure();
        body.put("afterFailedTrial", breaker.state().name());
        body.put("allowedAfterFailedTrial", breaker.allowRequest());
        clock.advance(Duration.ofSeconds(31));
        body.put("trialAllowedAgain", breaker.allowRequest());
        breaker.onSuccess();
        body.put("afterSuccessfulTrial", breaker.state().name());
        body.put("allowedAfterClosing", breaker.allowRequest());
        return body;
    }
}
