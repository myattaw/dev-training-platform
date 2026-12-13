package com.pracstack.checkout.tracing;

// BEGIN EDITABLE: imports
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.UUID;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
// END EDITABLE: imports

/**
 * Gives every request a correlation id: the caller's (when valid) or a new one. Runs once per
 * request, before everything else of the application (only the provided RequestContextCheckFilter
 * wraps it). Tomcat serves requests from a pool of reused threads.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 1)
public class CorrelationIdFilter extends OncePerRequestFilter {

    /** The id to use for a request whose X-Correlation-Id header is `incoming` (null when absent). */
    static String resolve(String incoming) {
        // BEGIN EDITABLE: resolve-correlation-id
        // matches() tests the whole value; find() would accept any value that merely contains 8 valid characters.
        if (incoming != null && CorrelationId.VALID.matcher(incoming).matches()) {
            return incoming;
        }
        return UUID.randomUUID().toString();
        // END EDITABLE: resolve-correlation-id
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        // BEGIN EDITABLE: correlation-filter
        String correlationId = resolve(request.getHeader(CorrelationId.HEADER));
        MDC.put(CorrelationId.MDC_KEY, correlationId);
        // Before the chain: once the body is written the response is committed and headers are ignored.
        response.setHeader(CorrelationId.HEADER, correlationId);
        try {
            chain.doFilter(request, response);
        } finally {
            // Tomcat reuses this thread for other requests: never leave the id behind.
            MDC.remove(CorrelationId.MDC_KEY);
        }
        // END EDITABLE: correlation-filter
    }
}
