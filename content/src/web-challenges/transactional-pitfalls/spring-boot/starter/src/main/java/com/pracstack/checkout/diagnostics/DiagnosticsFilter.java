package com.pracstack.checkout.diagnostics;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** Diagnostics (provided, read-only): records the transactions of each request (except /api/_diagnostics/**). */
@Component
public class DiagnosticsFilter extends OncePerRequestFilter {
    private final TransactionLog transactions;

    public DiagnosticsFilter(TransactionLog transactions) {
        this.transactions = transactions;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return request.getRequestURI().startsWith("/api/_diagnostics");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        transactions.reset();
        boolean failed = true;
        try {
            chain.doFilter(request, response);
            failed = false;
        } finally {
            transactions.finish(request.getMethod(), request.getRequestURI(), failed ? 500 : response.getStatus());
        }
    }
}
