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
        LocalDateTime local = LocalDateTime.ofInstant(now, ZONE);
        LocalDateTime scheduled = local.toLocalDate().atTime(jobTime);
        boolean ranToday = lastRun != null
                && LocalDateTime.ofInstant(lastRun, ZONE).toLocalDate().equals(local.toLocalDate());
        return !local.isBefore(scheduled) && !ranToday;
        // END EDITABLE: is-due
    }
}
