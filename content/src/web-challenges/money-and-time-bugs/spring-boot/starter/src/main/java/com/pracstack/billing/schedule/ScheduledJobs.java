package com.pracstack.billing.schedule;

import java.time.Duration;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.Map;

/** The nightly jobs and their local start times (provided). */
public final class ScheduledJobs {
    /** Every job time is a wall-clock time in New York. */
    public static final ZoneId ZONE = ZoneId.of("America/New_York");

    /** The scheduler wakes up every 5 minutes and asks BillingSchedule.isDue for each job. */
    public static final Duration TICK = Duration.ofMinutes(5);

    public static final Map<String, LocalTime> TIMES = Map.of(
            "nightly-billing", LocalTime.of(1, 30),
            "usage-rollup", LocalTime.of(2, 30));

    private ScheduledJobs() {
    }
}
