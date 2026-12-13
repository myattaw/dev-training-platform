package com.pracstack.reports.reports;

// BEGIN EDITABLE: imports
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.locks.ReentrantLock;
import org.springframework.stereotype.Service;
// END EDITABLE: imports

/**
 * The sales report of a region, cached for 60 minutes. Called by many request
 * threads at the same time.
 */
@Service
public class ReportService {
    private final ReportCache cache;
    private final ReportCalculator calculator;

    public ReportService(ReportCache cache, ReportCalculator calculator) {
        this.cache = cache;
        this.calculator = calculator;
    }

    // BEGIN EDITABLE: report-flight-state
    /** One lock per region: callers for the same region queue up, other regions do not wait. */
    private final ConcurrentHashMap<String, ReentrantLock> locks = new ConcurrentHashMap<>();
    // END EDITABLE: report-flight-state

    // BEGIN EDITABLE: report-single-flight
    /** The region's report: from the cache, or computed (about 300 ms) and cached. */
    public SalesReport getReport(String region) {
        SalesReport cached = cache.get(region);
        if (cached != null) {
            return cached;
        }
        ReentrantLock lock = locks.computeIfAbsent(region, r -> new ReentrantLock());
        lock.lock();
        try {
            // While this caller waited, the one before it may have cached a fresh report.
            SalesReport refreshed = cache.get(region);
            if (refreshed != null) {
                return refreshed;
            }
            SalesReport fresh = calculator.compute(region);
            cache.put(region, fresh);
            return fresh;
        } finally {
            // Also after an exception: the next caller tries again.
            lock.unlock();
        }
    }
    // END EDITABLE: report-single-flight
}
