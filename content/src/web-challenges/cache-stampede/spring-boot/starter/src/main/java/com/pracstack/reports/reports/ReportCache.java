package com.pracstack.reports.reports;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

/**
 * The report cache (provided, read-only): one entry per region, each kept for
 * {@link #TIME_TO_LIVE} by the cache clock. It is safe to call from many threads.
 */
@Component
public class ReportCache {
    public static final Duration TIME_TO_LIVE = Duration.ofMinutes(60);

    private record Entry(SalesReport report, Instant expiresAt) {}

    private final Map<String, Entry> entries = new ConcurrentHashMap<>();
    private final FakeClock clock;

    public ReportCache(FakeClock clock) {
        this.clock = clock;
    }

    /** The cached report of the region, or null when there is none or it has expired. */
    public SalesReport get(String region) {
        Entry entry = entries.get(region);
        if (entry == null || !clock.now().isBefore(entry.expiresAt())) {
            return null;
        }
        return entry.report();
    }

    /** Caches the report of the region for 60 minutes. */
    public void put(String region, SalesReport report) {
        entries.put(region, new Entry(report, clock.now().plus(TIME_TO_LIVE)));
    }
}
