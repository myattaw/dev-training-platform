package com.pracstack.catalog.diagnostics;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Diagnostics (provided): resets the counters before each request and keeps
 * what the last request sent to the database (requests to /api/_diagnostics/
 * are not measured). A summary line is printed to the Output tab.
 */
@Component
public class DiagnosticsFilter extends OncePerRequestFilter {
    private static final Logger log = LoggerFactory.getLogger("diagnostics");

    /** The last measured request. */
    public record LastRequest(String method, String path, JdbcRoundTrips.Snapshot counts) {}

    private static volatile LastRequest last;

    public static LastRequest last() {
        return last;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String path = request.getRequestURI();
        if (path.startsWith("/api/_diagnostics/")) {
            chain.doFilter(request, response);
            return;
        }
        JdbcRoundTrips.reset();
        try {
            chain.doFilter(request, response);
        } finally {
            JdbcRoundTrips.Snapshot counts = JdbcRoundTrips.snapshot();
            last = new LastRequest(request.getMethod(), path, counts);
            log.info("{} {}: {} database round trips ({} single statements, {} JDBC batches carrying {} rows, {} commits/rollbacks)",
                    request.getMethod(), path, counts.queries(), counts.statements(), counts.batches(),
                    counts.batchedRows(), counts.commits());
        }
    }
}
