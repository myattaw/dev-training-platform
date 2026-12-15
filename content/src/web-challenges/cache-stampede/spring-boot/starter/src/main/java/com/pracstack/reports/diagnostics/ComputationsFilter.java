package com.pracstack.reports.diagnostics;

import com.pracstack.reports.reports.ReportCalculator;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Diagnostics (provided): counts the report computations that finished during
 * the last request (requests to /api/_diagnostics/ are not measured).
 */
@Component
public class ComputationsFilter extends OncePerRequestFilter {
    /** The last measured request and its computations. */
    public record LastRequest(String method, String path, int computations) {}

    private static volatile LastRequest last;

    private final ReportCalculator calculator;

    public ComputationsFilter(ReportCalculator calculator) {
        this.calculator = calculator;
    }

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
        int before = calculator.finished();
        try {
            chain.doFilter(request, response);
        } finally {
            last = new LastRequest(request.getMethod(), path, calculator.finished() - before);
        }
    }
}
