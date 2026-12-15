package com.pracstack.availability.resilience;

/**
 * Thrown instead of calling the inventory service while the circuit is open
 * (provided). The controller answers 503 with a Retry-After header.
 */
public class CircuitOpenException extends RuntimeException {
    private final long retryAfterSeconds;

    public CircuitOpenException(long retryAfterSeconds) {
        super("the inventory circuit is open");
        this.retryAfterSeconds = retryAfterSeconds;
    }

    public long retryAfterSeconds() {
        return retryAfterSeconds;
    }
}
