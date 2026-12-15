package com.pracstack.accounts.web;

import com.pracstack.accounts.search.CustomerSearchRepository;
import com.pracstack.accounts.search.CustomerView;
import com.pracstack.accounts.search.InvalidSearchException;
import java.util.List;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/customers")
public class CustomerController {
    /** Longer search terms are rejected with 400. */
    public static final int MAX_QUERY_LENGTH = 100;

    private final CustomerSearchRepository search;
    private final JdbcTemplate jdbc;

    public CustomerController(CustomerSearchRepository search, JdbcTemplate jdbc) {
        this.search = search;
        this.jdbc = jdbc;
    }

    /** GET /api/customers: every customer, by id. */
    @GetMapping
    public List<CustomerView> all() {
        return jdbc.query("SELECT id, name, city, email, signed_up FROM customers ORDER BY id", CustomerView.ROW_MAPPER);
    }

    /** GET /api/customers/search?q=harbor&sort=name&dir=asc */
    @GetMapping("/search")
    public List<CustomerView> search(
            @RequestParam(defaultValue = "") String q,
            @RequestParam(defaultValue = "name") String sort,
            @RequestParam(defaultValue = "asc") String dir) {
        if (q.length() > MAX_QUERY_LENGTH) {
            throw new InvalidSearchException("q must be at most " + MAX_QUERY_LENGTH + " characters.");
        }
        return search.search(q, sort, dir);
    }

    @ExceptionHandler(InvalidSearchException.class)
    public ResponseEntity<Map<String, String>> invalidSearch(InvalidSearchException e) {
        return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
    }
}
