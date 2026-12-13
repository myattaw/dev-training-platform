package com.pracstack.checkout.tracing;

import com.pracstack.checkout.logs.LogCapture;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Diagnostics (provided, read-only): the outermost filter. It wraps CorrelationIdFilter and,
 * when the request is done, records what a pooled Tomcat thread would carry into the next
 * request: an MDC that still holds a correlation id means the next request served by this
 * thread logs under the wrong id until something overwrites it. It also records which log
 * lines the request produced (requests are handled one at a time in the tests). Requests to
 * /api/_diagnostics/ are not recorded. See GET /api/_diagnostics/last-request.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class RequestContextCheckFilter extends OncePerRequestFilter {
    private static final Logger log = LoggerFactory.getLogger(RequestContextCheckFilter.class);

    /** What the last request left behind. */
    public record LastRequest(String method, String path, int status, String responseCorrelationId,
            String correlationIdLeftInMdc, long firstLine, long endLine) {
    }

    private static volatile LastRequest last;

    private final LogCapture logs;

    public RequestContextCheckFilter(LogCapture logs) {
        this.logs = logs;
    }

    public static LastRequest last() {
        return last;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String path = request.getRequestURI();
        if (path.startsWith("/api/_diagnostics/") || path.startsWith("/payment-service/")) {
            chain.doFilter(request, response);
            return;
        }
        long first = logs.nextSequence();
        try {
            chain.doFilter(request, response);
        } finally {
            String left = MDC.get(CorrelationId.MDC_KEY);
            last = new LastRequest(request.getMethod(), path, response.getStatus(),
                    response.getHeader(CorrelationId.HEADER), left, first, logs.nextSequence());
            if (left != null) {
                log.warn("MDC still holds correlationId={} after {} {} returned: the next request served by"
                        + " thread {} starts with it", left, request.getMethod(), path, Thread.currentThread().getName());
            }
        }
    }
}
