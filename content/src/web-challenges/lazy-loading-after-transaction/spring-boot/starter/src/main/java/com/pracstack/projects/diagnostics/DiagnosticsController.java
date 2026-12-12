package com.pracstack.projects.diagnostics;

import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * GET /api/_diagnostics/last-request?maxQueries=N: how many SQL statements the
 * previous request ran, and whether that is within a budget of N.
 *
 * { "method": "GET", "path": "/api/projects", "queries": 39, "maxQueries": 3, "withinBudget": false }
 */
@RestController
@RequestMapping("/api/_diagnostics")
public class DiagnosticsController {
    private final SqlDiagnostics diagnostics;

    public DiagnosticsController(SqlDiagnostics diagnostics) {
        this.diagnostics = diagnostics;
    }

    @GetMapping("/last-request")
    public ResponseEntity<Map<String, Object>> lastRequest(@RequestParam(required = false) Integer maxQueries) {
        SqlDiagnostics.LastRequest last = diagnostics.last();
        if (last == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "No request has been recorded yet: call an endpoint first."));
        }
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("method", last.method());
        body.put("path", last.path());
        body.put("queries", last.queries());
        body.put("maxQueries", maxQueries);
        body.put("withinBudget", maxQueries == null ? null : last.queries() <= maxQueries);
        return ResponseEntity.ok(body);
    }
}
