package com.pracstack.reports.reports;

// BEGIN EDITABLE: imports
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
    // State shared by all callers (fields) goes here.
    // END EDITABLE: report-flight-state

    // BEGIN EDITABLE: report-single-flight
    /** The region's report: from the cache, or computed (about 300 ms) and cached. */
    public SalesReport getReport(String region) {
        SalesReport cached = cache.get(region);
        if (cached != null) {
            return cached;
        }
        SalesReport fresh = calculator.compute(region);
        cache.put(region, fresh);
        return fresh;
    }
    // END EDITABLE: report-single-flight
}
