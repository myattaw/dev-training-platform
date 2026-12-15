package com.pracstack.storefront.cache;

import java.util.ArrayList;
import java.util.List;

/**
 * What the cache did during the current request (provided, for diagnostics).
 * Requests that send the header {@code X-Simulate-Concurrent-Reader: true}
 * also switch on the concurrent storefront reader (see {@link CatalogCache}).
 */
public final class CacheActivity {
    /** One cache operation: HIT, MISS, EVICT or CONCURRENT_READ. */
    public record Event(String key, String kind) {}

    private static final ThreadLocal<List<Event>> EVENTS = new ThreadLocal<>();
    private static final ThreadLocal<Boolean> CONCURRENT_READER = new ThreadLocal<>();

    private CacheActivity() {}

    public static void start(boolean simulateConcurrentReader) {
        EVENTS.set(new ArrayList<>());
        CONCURRENT_READER.set(simulateConcurrentReader);
    }

    public static List<Event> finish() {
        List<Event> events = EVENTS.get();
        EVENTS.remove();
        CONCURRENT_READER.remove();
        return events == null ? List.of() : List.copyOf(events);
    }

    static void record(String key, String kind) {
        List<Event> events = EVENTS.get();
        if (events != null) events.add(new Event(key, kind));
    }

    static boolean simulatingConcurrentReader() {
        return Boolean.TRUE.equals(CONCURRENT_READER.get());
    }
}
