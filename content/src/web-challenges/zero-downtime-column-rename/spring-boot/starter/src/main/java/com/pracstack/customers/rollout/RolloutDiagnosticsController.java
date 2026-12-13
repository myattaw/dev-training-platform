package com.pracstack.customers.rollout;

import java.util.LinkedHashMap;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Diagnostics (provided, read-only): drive the rollout like the deploy pipeline would.
 *
 * POST /api/_diagnostics/migrate/reset      back to release 1 (schema, seed data, release 1 running)
 * POST /api/_diagnostics/migrate/expand     run your expand step
 * POST /api/_diagnostics/migrate/backfill   run your backfill step (repeatable)
 * POST /api/_diagnostics/rollout/retire-legacy   stop the release 1 instances
 * POST /api/_diagnostics/migrate/contract   run your contract step
 * GET  /api/_diagnostics/schema             columns and rollout state
 */
@RestController
public class RolloutDiagnosticsController {
    private static final Logger log = LoggerFactory.getLogger("migration");

    private final MigrationRunner runner;

    public RolloutDiagnosticsController(MigrationRunner runner) {
        this.runner = runner;
    }

    @PostMapping("/api/_diagnostics/migrate/{step}")
    public ResponseEntity<Map<String, Object>> migrate(@PathVariable String step) {
        return switch (step) {
            case "reset" -> ResponseEntity.ok(runner.reset());
            case "expand" -> ResponseEntity.ok(runner.expand());
            case "backfill" -> ResponseEntity.ok(runner.backfill());
            case "contract" -> ResponseEntity.ok(runner.contract());
            default -> ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("error", "unknown-step", "steps", "reset, expand, backfill, contract"));
        };
    }

    @PostMapping("/api/_diagnostics/rollout/retire-legacy")
    public Map<String, Object> retireLegacy() {
        return runner.retireLegacy();
    }

    @GetMapping("/api/_diagnostics/schema")
    public Map<String, Object> schema() {
        return runner.schema();
    }

    @ExceptionHandler(RolloutRefusedException.class)
    public ResponseEntity<Map<String, Object>> refused(RolloutRefusedException e) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("error", e.error());
        body.put("message", e.getMessage());
        if (e.unsyncedRows() != null) {
            body.put("unsyncedRows", e.unsyncedRows());
        }
        log.warn("refused: {} ({})", e.error(), e.getMessage());
        return ResponseEntity.status(HttpStatus.CONFLICT).body(body);
    }

    @ExceptionHandler(RuntimeException.class)
    public ResponseEntity<Map<String, Object>> failed(RuntimeException e) {
        Throwable root = e;
        while (root.getCause() != null) {
            root = root.getCause();
        }
        log.error("migration step failed: {}", root.getMessage());
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("error", "migration-failed");
        body.put("message", String.valueOf(root.getMessage()));
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(body);
    }
}
