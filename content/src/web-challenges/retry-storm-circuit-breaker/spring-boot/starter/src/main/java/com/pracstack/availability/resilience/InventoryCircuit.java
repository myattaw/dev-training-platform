package com.pracstack.availability.resilience;

import org.springframework.stereotype.Component;

/**
 * Holds the circuit breaker of the inventory service (provided): one breaker for
 * all requests. POST /api/_diagnostics/reset replaces it with a new, closed one.
 */
@Component
public class InventoryCircuit {
    private final AdjustableClock clock;
    private volatile CircuitBreaker current;

    public InventoryCircuit(AdjustableClock clock) {
        this.clock = clock;
        this.current = new CircuitBreaker(clock);
    }

    public CircuitBreaker current() {
        return current;
    }

    public void reset() {
        current = new CircuitBreaker(clock);
    }
}
