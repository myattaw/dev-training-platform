package com.pracstack.storefront.diagnostics;

import com.pracstack.storefront.cache.CacheActivity;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Diagnostics (provided): records the cache operations of every request
 * (requests to /api/_diagnostics/ are not measured), and switches on the
 * concurrent storefront reader for requests that send
 * {@code X-Simulate-Concurrent-Reader: true}.
 */
@Component
public class CacheDiagnosticsFilter extends OncePerRequestFilter {
    public static final String CONCURRENT_READER_HEADER = "X-Simulate-Concurrent-Reader";

    /** The last measured request and its cache operations. */
    public record LastRequest(String method, String path, List<CacheActivity.Event> events) {}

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
        CacheActivity.start("true".equalsIgnoreCase(request.getHeader(CONCURRENT_READER_HEADER)));
        try {
            chain.doFilter(request, response);
        } finally {
            last = new LastRequest(request.getMethod(), path, CacheActivity.finish());
        }
    }
}
