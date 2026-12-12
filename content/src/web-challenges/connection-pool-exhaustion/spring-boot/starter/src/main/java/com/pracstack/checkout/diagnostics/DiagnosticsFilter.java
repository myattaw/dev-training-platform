package com.pracstack.checkout.diagnostics;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Diagnostics (provided): keeps the gateway calls made by the last request
 * (requests to /api/_diagnostics/ are not measured).
 */
@Component
public class DiagnosticsFilter extends OncePerRequestFilter {

    /** The last measured request and its gateway calls. */
    public record LastRequest(String method, String path, List<GatewayCallLog.Call> calls) {}

    private static volatile LastRequest last;

    private final GatewayCallLog calls;

    public DiagnosticsFilter(GatewayCallLog calls) {
        this.calls = calls;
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
        calls.startRequest();
        try {
            chain.doFilter(request, response);
        } finally {
            last = new LastRequest(request.getMethod(), path, calls.endRequest());
        }
    }
}
