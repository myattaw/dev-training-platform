package com.pracstack.reports.web;

import com.pracstack.reports.reports.Regions;
import com.pracstack.reports.reports.ReportService;
import com.pracstack.reports.reports.ReportUnavailableException;
import com.pracstack.reports.reports.SalesReport;
import java.util.Locale;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

/** The report endpoint (provided). */
@RestController
public class ReportController {
    private final ReportService reports;

    public ReportController(ReportService reports) {
        this.reports = reports;
    }

    @GetMapping("/api/reports/{region}")
    public ResponseEntity<?> report(@PathVariable String region) {
        String code = region.strip().toLowerCase(Locale.ROOT);
        if (!Regions.ALL.contains(code)) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", "Unknown region.", "region", code));
        }
        SalesReport report = reports.getReport(code);
        return ResponseEntity.ok(report);
    }

    /**
     * 503 when the report could not be computed, also when the exception arrives
     * wrapped (CompletionException, ExecutionException, ...); 500 otherwise.
     */
    @ExceptionHandler(RuntimeException.class)
    public ResponseEntity<Map<String, Object>> failed(RuntimeException e) {
        for (Throwable t = e; t != null; t = t.getCause()) {
            if (t instanceof ReportUnavailableException unavailable) {
                return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                        .body(Map.of("message", unavailable.getMessage()));
            }
        }
        e.printStackTrace(System.out);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of("message", "Internal error."));
    }
}
