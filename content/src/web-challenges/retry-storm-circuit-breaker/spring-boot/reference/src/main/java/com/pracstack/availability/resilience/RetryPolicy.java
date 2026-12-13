package com.pracstack.availability.resilience;

// BEGIN EDITABLE: imports
import com.pracstack.availability.inventory.InventoryException;
import java.time.Duration;
import java.util.concurrent.ThreadLocalRandom;
// END EDITABLE: imports
import org.springframework.stereotype.Component;

/** Which inventory failures are retried, and how long to wait before each retry. */
@Component
public class RetryPolicy {
    /** Attempts per request, the first one included. */
    public static final int MAX_ATTEMPTS = 3;
    /** The delay before the first retry; it doubles for every further retry. */
    public static final Duration BASE_DELAY = Duration.ofMillis(200);
    /** No delay is longer than this, before jitter. */
    public static final Duration MAX_DELAY = Duration.ofSeconds(2);
    /** Each delay is multiplied by a random factor between 1 - JITTER and 1 + JITTER. */
    public static final double JITTER = 0.2;

    /** True when a failed call may succeed if it is sent again a moment later. */
    public boolean isRetryable(InventoryException failure) {
        // BEGIN EDITABLE: retryable-failures
        // Timeouts and "try again later" statuses; 400, 404 and 500 would fail the same way again.
        return failure.isTimeout() || failure.status() == 502 || failure.status() == 503 || failure.status() == 504;
        // END EDITABLE: retryable-failures
    }

    /** How long to wait before retry number {@code retry} (1 = before the second attempt). */
    public Duration backoffDelay(int retry) {
        // BEGIN EDITABLE: backoff-delay
        long nominal = Math.min(MAX_DELAY.toMillis(), BASE_DELAY.toMillis() << Math.min(retry - 1, 20));
        double factor = ThreadLocalRandom.current().nextDouble(1 - JITTER, 1 + JITTER);
        return Duration.ofMillis(Math.round(nominal * factor));
        // END EDITABLE: backoff-delay
    }
}
