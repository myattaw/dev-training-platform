package com.pracstack.availability.diagnostics;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** Diagnostics (provided): records each request except those to /api/_diagnostics/. */
@Component
public class DiagnosticsFilter extends OncePerRequestFilter {
    private final RequestRecorder recorder;

    public DiagnosticsFilter(RequestRecorder recorder) {
        this.recorder = recorder;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (request.getRequestURI().startsWith("/api/_diagnostics/")) {
            chain.doFilter(request, response);
            return;
        }
        recorder.start(request.getMethod(), request.getRequestURI());
        try {
            chain.doFilter(request, response);
        } finally {
            recorder.end();
        }
    }
}
