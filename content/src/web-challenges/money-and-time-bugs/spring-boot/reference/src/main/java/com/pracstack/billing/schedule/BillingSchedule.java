package com.pracstack.billing.schedule;

// BEGIN EDITABLE: imports
import java.time.Instant;
import java.time.LocalDate;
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
        LocalDate today = now.atZone(ZONE).toLocalDate();
        // ZonedDateTime.of resolves the local time in the zone: in an overlap it takes the
        // earlier offset (the first 01:30); in a gap it moves later by the gap (02:30 -> 03:30).
        Instant scheduled = ZonedDateTime.of(today, jobTime, ZONE).toInstant();
        // At most one run per local date, whatever the clocks did.
        boolean ranToday = lastRun != null && lastRun.atZone(ZONE).toLocalDate().equals(today);
        return !now.isBefore(scheduled) && !ranToday;
        // END EDITABLE: is-due
    }
}
