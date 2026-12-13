package com.pracstack.accounts.diagnostics;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** Records the SQL statements of each GET /api/customers/search request (read-only diagnostics). */
@Component
public class SearchCaptureFilter extends OncePerRequestFilter {
    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !request.getRequestURI().equals("/api/customers/search");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        SqlCapture.begin();
        try {
            chain.doFilter(request, response);
        } finally {
            String query = request.getQueryString();
            SqlCapture.end(request.getRequestURI() + (query == null ? "" : "?" + query), request.getParameter("q"));
        }
    }
}
