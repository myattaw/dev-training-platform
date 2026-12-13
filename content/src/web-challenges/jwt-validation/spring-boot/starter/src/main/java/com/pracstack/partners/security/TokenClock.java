package com.pracstack.partners.security;

import org.springframework.stereotype.Component;

/**
 * The current time for token checks, in seconds since the epoch (JWT "NumericDate").
 * The sandbox clock is fixed at 2027-01-01T00:00:00Z (1798761600) so that the test tokens
 * never expire; in production this would read the system clock.
 */
@Component
public class TokenClock {
    public static final long FIXED_NOW = 1_798_761_600L;

    public long nowEpochSeconds() {
        return FIXED_NOW;
    }
}
