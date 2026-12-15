package com.pracstack.catalog.diagnostics;

import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Diagnostics (provided): GET /api/_diagnostics/last-request?maxQueries=N reports
 * the database round trips of the last request (not counting /api/_diagnostics/
 * requests) and whether they stayed within N.
 */
@RestController
public class DiagnosticsController {

    @GetMapping("/api/_diagnostics/last-request")
    public ResponseEntity<Map<String, Object>> lastRequest(@RequestParam(required = false) Integer maxQueries) {
        DiagnosticsFilter.LastRequest last = DiagnosticsFilter.last();
        if (last == null) {
            return ResponseEntity.status(404).body(Map.of("message", "No request has been measured yet."));
        }
        JdbcRoundTrips.Snapshot counts = last.counts();
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("method", last.method());
        body.put("path", last.path());
        body.put("queries", counts.queries());
        body.put("statements", counts.statements());
        body.put("batches", counts.batches());
        body.put("batchedRows", counts.batchedRows());
        body.put("commits", counts.commits());
        if (maxQueries != null) {
            body.put("maxQueries", maxQueries);
            body.put("withinBudget", counts.queries() <= maxQueries);
        }
        return ResponseEntity.ok(body);
    }
}
