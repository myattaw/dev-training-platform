package com.pracstack.billing.schedule;

// BEGIN EDITABLE: imports
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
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
        // Due during the tick in which the wall clock shows the job time.
        LocalTime wallClock = LocalDateTime.ofInstant(now, ZONE).toLocalTime();
        return !wallClock.isBefore(jobTime) && wallClock.isBefore(jobTime.plus(ScheduledJobs.TICK));
        // END EDITABLE: is-due
    }
}
