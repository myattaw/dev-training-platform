package com.pracstack.accounts.diagnostics;

import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * GET /api/_diagnostics/last-search: the SQL text the previous search request sent.
 *
 * { "path": "/api/customers/search?q=harbor", "q": "harbor",
 *   "statements": ["SELECT ... WHERE LOWER(name) LIKE ? ESCAPE '\\' ORDER BY ..."],
 *   "searchTermInSql": false }
 *
 * searchTermInSql is true when the letters and digits of q (at least three) appear in the
 * text of a statement: the search term was written into the SQL instead of being bound.
 */
@RestController
@RequestMapping("/api/_diagnostics")
public class DiagnosticsController {
    @GetMapping("/last-search")
    public ResponseEntity<Map<String, Object>> lastSearch() {
        SqlCapture.LastSearch last = SqlCapture.last();
        if (last == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "No search has been recorded yet: call GET /api/customers/search first."));
        }
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("path", last.path());
        body.put("q", last.q());
        body.put("statements", last.statements());
        body.put("searchTermInSql", last.searchTermInSql());
        return ResponseEntity.ok(body);
    }
}
