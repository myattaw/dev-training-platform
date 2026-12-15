package com.pracstack.reports.reports;

// BEGIN EDITABLE: imports
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicReference;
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
    /** The refresh in progress, shared by everybody who misses. */
    private final AtomicReference<CompletableFuture<SalesReport>> inFlight = new AtomicReference<>();
    // END EDITABLE: report-flight-state

    // BEGIN EDITABLE: report-single-flight
    public SalesReport getReport(String region) {
        SalesReport cached = cache.get(region);
        if (cached != null) {
            return cached;
        }
        CompletableFuture<SalesReport> mine = new CompletableFuture<>();
        if (!inFlight.compareAndSet(null, mine)) {
            CompletableFuture<SalesReport> running = inFlight.get();
            if (running != null) {
                return running.join();
            }
        }
        try {
            SalesReport fresh = calculator.compute(region);
            cache.put(region, fresh);
            mine.complete(fresh);
            return fresh;
        } catch (RuntimeException e) {
            mine.completeExceptionally(e);
            throw e;
        } finally {
            inFlight.compareAndSet(mine, null);
        }
    }
    // END EDITABLE: report-single-flight
}
