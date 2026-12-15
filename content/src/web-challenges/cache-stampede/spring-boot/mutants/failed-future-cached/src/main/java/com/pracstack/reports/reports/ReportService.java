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
    /** The computation in progress for each region. */
    private final ConcurrentHashMap<String, CompletableFuture<SalesReport>> inFlight = new ConcurrentHashMap<>();
    // END EDITABLE: report-flight-state

    // BEGIN EDITABLE: report-single-flight
    public SalesReport getReport(String region) {
        SalesReport cached = cache.get(region);
        if (cached != null) {
            return cached;
        }
        CompletableFuture<SalesReport> mine = new CompletableFuture<>();
        CompletableFuture<SalesReport> running = inFlight.putIfAbsent(region, mine);
        if (running != null) {
            return running.join();
        }
        try {
            SalesReport fresh = calculator.compute(region);
            cache.put(region, fresh);
            mine.complete(fresh);
            inFlight.remove(region, mine);
            return fresh;
        } catch (RuntimeException e) {
            mine.completeExceptionally(e);
            throw e;
        }
    }
    // END EDITABLE: report-single-flight
}
