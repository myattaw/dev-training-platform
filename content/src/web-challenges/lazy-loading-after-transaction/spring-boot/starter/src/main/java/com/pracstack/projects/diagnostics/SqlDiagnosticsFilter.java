package com.pracstack.projects.diagnostics;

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
 * Counts the SQL statements of each request, from the first filter to the end of
 * the JSON response (lazy loads during serialization included), and records the
 * result for GET /api/_diagnostics/last-request. Requests to /api/_diagnostics
 * are not recorded.
 */
@Component
public class SqlDiagnosticsFilter extends OncePerRequestFilter {
    private static final Logger log = LoggerFactory.getLogger(SqlDiagnosticsFilter.class);
    private final SqlDiagnostics diagnostics;

    public SqlDiagnosticsFilter(SqlDiagnostics diagnostics) {
        this.diagnostics = diagnostics;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return request.getRequestURI().startsWith("/api/_diagnostics");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        SqlStatementCounter.reset();
        try {
            chain.doFilter(request, response);
        } finally {
            int queries = SqlStatementCounter.count();
            String query = request.getQueryString();
            String path = request.getRequestURI() + (query == null ? "" : "?" + query);
            diagnostics.record(request.getMethod(), path, queries);
            log.info("{} {} ran {} SQL statement(s)", request.getMethod(), path, queries);
        }
    }
}
