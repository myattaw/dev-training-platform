package com.pracstack.reports.reports;

import java.time.Duration;
import java.time.Instant;
import org.springframework.stereotype.Component;

/**
 * The cache's clock (provided). It stands still unless the diagnostics move it,
 * so the top of the hour can be reproduced without waiting.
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
