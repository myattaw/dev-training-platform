package com.pracstack.availability.resilience;

// BEGIN EDITABLE: imports
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
// END EDITABLE: imports

/**
 * The circuit breaker of the inventory service. One instance is shared by every
 * request (InventoryCircuit), so its methods are synchronized.
 */
public class CircuitBreaker {
    /** Consecutive failed calls that open the circuit. */
    public static final int FAILURE_THRESHOLD = 5;
    /** How long the circuit stays open before it lets a trial call through. */
    public static final Duration COOLDOWN = Duration.ofSeconds(30);

    private final Clock clock;

    public CircuitBreaker(Clock clock) {
        this.clock = clock;
    }

    // BEGIN EDITABLE: breaker-outcomes
    private CircuitState state = CircuitState.CLOSED;
    private int consecutiveFailures;
    private Instant openedAt;
    private boolean trialInFlight;

    /** A call reached the inventory service and it answered. */
    public synchronized void onSuccess() {
        consecutiveFailures = 0;
        trialInFlight = false;
        state = CircuitState.CLOSED;
    }

    /** A call failed with a retryable failure (the service is in trouble). */
    public synchronized void onFailure() {
        trialInFlight = false;
        consecutiveFailures++;
        if (state == CircuitState.HALF_OPEN || consecutiveFailures >= FAILURE_THRESHOLD) {
            state = CircuitState.OPEN;
            openedAt = clock.instant();
            consecutiveFailures = 0;
        }
    }

    /** The current state, for diagnostics. */
    public synchronized CircuitState state() {
        return state;
    }
    // END EDITABLE: breaker-outcomes

    // BEGIN EDITABLE: breaker-permission
    /** Whether a call may go to the inventory service now. */
    public synchronized boolean allowRequest() {
        if (state == CircuitState.OPEN && !clock.instant().isBefore(openedAt.plus(COOLDOWN))) {
            state = CircuitState.HALF_OPEN;
        }
        if (state == CircuitState.CLOSED) return true;
        if (state == CircuitState.HALF_OPEN && !trialInFlight) {
            trialInFlight = true; // the one trial call
            return true;
        }
        return false;
    }

    /** Whole seconds until a call may be allowed again (at least 1), for Retry-After. */
    public synchronized long retryAfterSeconds() {
        if (state != CircuitState.OPEN) return 1; // a trial call is running
        long ms = Duration.between(clock.instant(), openedAt.plus(COOLDOWN)).toMillis();
        return Math.max(1, (ms + 999) / 1000);
    }
    // END EDITABLE: breaker-permission
}
