package com.pracstack.customers.legacy;

import com.pracstack.customers.rollout.SchemaRollout;
import java.sql.PreparedStatement;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/**
 * Release 1, still running during the rolling deploy (provided, read-only). It is the code
 * that is already in production: it knows only the `phone` column, uses plain SQL, and cannot
 * be changed by this release. Every request is printed to the Output tab.
 *
 * GET  /api/_legacy/customers/{id}          { "id", "name", "phone" }
 * POST /api/_legacy/customers               { "name", "phone" } → 201
 * PUT  /api/_legacy/customers/{id}/phone    { "phone" } → 200
 *
 * When a statement fails (for example because `phone` no longer exists), it answers 500 like
 * the release 1 instances did in INC-7310. After POST /api/_diagnostics/rollout/retire-legacy
 * it answers 410: its instances are gone.
 */
@RestController
public class LegacyCustomerController {
    private static final Logger log = LoggerFactory.getLogger("release-1");

    public record LegacyCustomerRequest(String name, String phone) {
    }

    public record LegacyPhoneRequest(String phone) {
    }

    private final JdbcTemplate jdbc;
    private final SchemaRollout rollout;

    public LegacyCustomerController(JdbcTemplate jdbc, SchemaRollout rollout) {
        this.jdbc = jdbc;
        this.rollout = rollout;
    }

    @GetMapping("/api/_legacy/customers/{id}")
    public ResponseEntity<?> get(@PathVariable long id) {
        if (!rollout.legacyRunning()) {
            return retired();
        }
        List<Map<String, Object>> rows = jdbc.queryForList("SELECT id, name, phone FROM customers WHERE id = ?", id);
        if (rows.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "not-found"));
        }
        log.info("GET customer {} -> 200", id);
        return ResponseEntity.ok(json(rows.get(0)));
    }

    @PostMapping("/api/_legacy/customers")
    public ResponseEntity<?> create(@RequestBody LegacyCustomerRequest request) {
        if (!rollout.legacyRunning()) {
            return retired();
        }
        if (blank(request.name()) || blank(request.phone())) {
            return ResponseEntity.badRequest().body(Map.of("error", "invalid-request"));
        }
        GeneratedKeyHolder keys = new GeneratedKeyHolder();
        jdbc.update(con -> {
            PreparedStatement ps = con.prepareStatement("INSERT INTO customers (name, phone) VALUES (?, ?)",
                    new String[] {"id"});
            ps.setString(1, request.name());
            ps.setString(2, request.phone());
            return ps;
        }, keys);
        long id = keys.getKey().longValue();
        log.info("POST customer {} -> 201", id);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("id", id);
        body.put("name", request.name());
        body.put("phone", request.phone());
        return ResponseEntity.status(HttpStatus.CREATED).body(body);
    }

    @PutMapping("/api/_legacy/customers/{id}/phone")
    public ResponseEntity<?> updatePhone(@PathVariable long id, @RequestBody LegacyPhoneRequest request) {
        if (!rollout.legacyRunning()) {
            return retired();
        }
        if (blank(request.phone())) {
            return ResponseEntity.badRequest().body(Map.of("error", "invalid-request"));
        }
        if (jdbc.update("UPDATE customers SET phone = ? WHERE id = ?", request.phone(), id) == 0) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "not-found"));
        }
        log.info("PUT customer {} phone -> 200", id);
        return get(id);
    }

    @ExceptionHandler(DataAccessException.class)
    public ResponseEntity<Map<String, Object>> crashed(DataAccessException e) {
        String message = String.valueOf(e.getMostSpecificCause().getMessage()).lines().findFirst().orElse("");
        log.error("500: {}", message);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("error", "release-1-crashed");
        body.put("message", message);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(body);
    }

    private static ResponseEntity<Map<String, Object>> retired() {
        return ResponseEntity.status(HttpStatus.GONE).body(Map.of("error", "release-1-retired"));
    }

    private static boolean blank(String value) {
        return value == null || value.isBlank() || value.length() > 100;
    }

    private static Map<String, Object> json(Map<String, Object> row) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("id", ((Number) row.get("ID")).longValue());
        body.put("name", row.get("NAME"));
        body.put("phone", row.get("PHONE"));
        return body;
    }
}
