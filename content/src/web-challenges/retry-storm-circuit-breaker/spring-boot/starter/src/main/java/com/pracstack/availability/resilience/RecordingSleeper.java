package com.pracstack.availability.resilience;

import com.pracstack.availability.diagnostics.RequestRecorder;
import java.time.Duration;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * The Sleeper of this application (provided): instead of blocking the thread, it
 * records the requested delay (GET /api/_diagnostics/inventory-calls) and moves
 * the application's clock forward by it, so tests stay fast.
 */
@Component
public class RecordingSleeper implements Sleeper {
    private static final Logger log = LoggerFactory.getLogger("sleeper");

    private final AdjustableClock clock;
    private final RequestRecorder recorder;

    public RecordingSleeper(AdjustableClock clock, RequestRecorder recorder) {
        this.clock = clock;
        this.recorder = recorder;
    }

    @Override
    public void sleep(Duration duration) {
        long ms = duration.toMillis();
        recorder.sleep(ms);
        clock.advance(duration);
        log.info("t={} ms slept {} ms before retrying", clock.elapsedMillis(), ms);
    }
}
