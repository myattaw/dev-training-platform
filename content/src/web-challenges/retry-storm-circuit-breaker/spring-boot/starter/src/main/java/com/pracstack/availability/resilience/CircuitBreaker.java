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
    // TODO (task "Open the circuit after 5 consecutive failures"): the breaker's state.

    /** A call reached the inventory service and it answered. */
    public synchronized void onSuccess() {
        throw new UnsupportedOperationException("Not implemented yet.");
    }

    /** A call failed with a retryable failure (the service is in trouble). */
    public synchronized void onFailure() {
        throw new UnsupportedOperationException("Not implemented yet.");
    }

    /** The current state, for diagnostics. */
    public synchronized CircuitState state() {
        throw new UnsupportedOperationException("Not implemented yet.");
    }
    // END EDITABLE: breaker-outcomes

    // BEGIN EDITABLE: breaker-permission
    /** Whether a call may go to the inventory service now. */
    public synchronized boolean allowRequest() {
        // TODO (task "Fail fast while open, then allow one trial call")
        throw new UnsupportedOperationException("Not implemented yet.");
    }

    /** Whole seconds until a call may be allowed again (at least 1), for Retry-After. */
    public synchronized long retryAfterSeconds() {
        throw new UnsupportedOperationException("Not implemented yet.");
    }
    // END EDITABLE: breaker-permission
}
