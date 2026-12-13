package com.pracstack.storefront.cache;

import java.time.Duration;
import java.time.Instant;
import org.springframework.stereotype.Component;

/**
 * The cache's clock (provided). It stands still unless the diagnostics move it
 * (POST /api/_diagnostics/clock/advance?minutes=61), so expiry can be tested
 * without waiting an hour.
 */
@Component
public class FakeClock {
    private Instant now = Instant.parse("2026-12-01T08:00:00Z");

    public synchronized Instant now() {
        return now;
    }

    public synchronized Instant advance(Duration duration) {
        now = now.plus(duration);
        return now;
    }
}
