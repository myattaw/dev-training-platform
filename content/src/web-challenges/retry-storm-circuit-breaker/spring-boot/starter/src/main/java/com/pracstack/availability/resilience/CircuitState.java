package com.pracstack.availability.resilience;

/** The states of a circuit breaker (provided). */
public enum CircuitState {
    CLOSED,
    OPEN,
    HALF_OPEN
}
