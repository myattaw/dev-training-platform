package com.pracstack.availability.resilience;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.concurrent.atomic.AtomicLong;
import org.springframework.stereotype.Component;

/**
 * The application's clock (provided): a java.time.Clock that only moves when it is
 * told to, so cooldowns can be tested without waiting. Backoff sleeps
 * (RecordingSleeper) and POST /api/_diagnostics/clock/advance move it forward.
 */
@Component
public class AdjustableClock extends Clock {
    private static final long START = Instant.parse("2026-01-01T00:00:00Z").toEpochMilli();
    private final AtomicLong millis = new AtomicLong(START);

    @Override
    public ZoneId getZone() {
        return ZoneOffset.UTC;
    }

    @Override
    public Clock withZone(ZoneId zone) {
        return this;
    }

    @Override
    public Instant instant() {
        return Instant.ofEpochMilli(millis.get());
    }

    @Override
    public long millis() {
        return millis.get();
    }

    public void advance(Duration duration) {
        millis.addAndGet(duration.toMillis());
    }

    /** Milliseconds since the application started. */
    public long elapsedMillis() {
        return millis.get() - START;
    }
}
