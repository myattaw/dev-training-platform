package com.pracstack.storefront.diagnostics;

import com.pracstack.storefront.cache.CacheActivity;
import com.pracstack.storefront.cache.CatalogCache;
import com.pracstack.storefront.cache.FakeClock;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Diagnostics (provided).
 *
 * <ul>
 *   <li>GET /api/_diagnostics/cache/last-request: the cache operations of the last
 *       request (hits, misses, evictions, concurrent reads);</li>
 *   <li>GET /api/_diagnostics/cache: the cached keys and the clock;</li>
 *   <li>POST /api/_diagnostics/clock/advance?minutes=61: moves the cache's clock.</li>
 * </ul>
 */
@RestController
public class CacheDiagnosticsController {
    private final CatalogCache cache;
    private final FakeClock clock;

    public CacheDiagnosticsController(CatalogCache cache, FakeClock clock) {
        this.cache = cache;
        this.clock = clock;
    }

    @GetMapping("/api/_diagnostics/cache/last-request")
    public ResponseEntity<Map<String, Object>> lastRequest() {
        CacheDiagnosticsFilter.LastRequest last = CacheDiagnosticsFilter.last();
        if (last == null) {
            return ResponseEntity.status(404).body(Map.of("message", "No request has been measured yet."));
        }
        long hits = count(last, "HIT");
        long misses = count(last, "MISS");
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("method", last.method());
        body.put("path", last.path());
        body.put("hits", hits);
        body.put("misses", misses);
        body.put("evictions", count(last, "EVICT"));
        body.put("concurrentReads", count(last, "CONCURRENT_READ"));
        body.put("servedFromCache", hits > 0 && misses == 0);
        body.put("operations", last.events());
        return ResponseEntity.ok(body);
    }

    @GetMapping("/api/_diagnostics/cache")
    public Map<String, Object> cache() {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("clock", clock.now().toString());
        body.put("timeToLiveMinutes", CatalogCache.TIME_TO_LIVE.toMinutes());
        body.put("keys", cache.keys());
        return body;
    }

    @PostMapping("/api/_diagnostics/clock/advance")
    public Map<String, Object> advance(@RequestParam(defaultValue = "61") int minutes) {
        int bounded = Math.max(1, Math.min(24 * 60, minutes));
        return Map.of("clock", clock.advance(Duration.ofMinutes(bounded)).toString());
    }

    private static long count(CacheDiagnosticsFilter.LastRequest last, String kind) {
        return last.events().stream().filter(e -> e.kind().equals(kind)).count();
    }
}
