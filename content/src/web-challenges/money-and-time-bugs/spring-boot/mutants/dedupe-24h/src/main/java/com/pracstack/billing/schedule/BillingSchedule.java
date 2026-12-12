package com.pracstack.billing.schedule;

// BEGIN EDITABLE: imports
import java.time.Duration;
import java.time.Instant;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import org.springframework.stereotype.Component;
// END EDITABLE: imports

/** Decides when a nightly job runs (contract: "Nightly jobs"). */
@Component
public class BillingSchedule {
    private static final ZoneId ZONE = ScheduledJobs.ZONE;

    /**
     * Called by the scheduler at every tick (every 5 minutes).
     *
     * @param jobTime the job's local start time in New York, e.g. 01:30
     * @param now     the current instant (a tick)
     * @param lastRun the instant of the job's previous run, or null if it has not run yet
     * @return true if the job must run now
     */
    public boolean isDue(LocalTime jobTime, Instant now, Instant lastRun) {
        // BEGIN EDITABLE: is-due
        Instant scheduled = ZonedDateTime.of(now.atZone(ZONE).toLocalDate(), jobTime, ZONE).toInstant();
        // Not again within a day of the last run.
        boolean ranRecently = lastRun != null && Duration.between(lastRun, now).compareTo(Duration.ofHours(24)) < 0;
        return !now.isBefore(scheduled) && !ranRecently;
        // END EDITABLE: is-due
    }
}
