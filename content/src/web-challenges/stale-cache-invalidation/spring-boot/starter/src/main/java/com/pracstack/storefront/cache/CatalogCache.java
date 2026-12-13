package com.pracstack.storefront.cache;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;
import org.springframework.stereotype.Component;

/**
 * The storefront's in-process cache (provided, read-only).
 *
 * <ul>
 *   <li>{@link #getOrLoad}: cache-aside. A hit returns the cached value; a miss
 *       calls the loader (which reads the database), caches the result for
 *       {@link #TIME_TO_LIVE} and returns it. A loader that throws caches nothing.</li>
 *   <li>{@link #evict} and {@link #evictByPrefix}: remove entries now. Nothing
 *       else ever removes an entry before it expires.</li>
 * </ul>
 *
 * <p>Concurrent storefront reader: the storefront is busy, so in production a
 * popular entry is read again within milliseconds of being evicted. When the
 * current request sent {@code X-Simulate-Concurrent-Reader: true}, every
 * eviction of a cached entry is immediately followed by such a read on another
 * thread: a cache miss that loads the entry again from the database (through its
 * last loader, in its own transaction) and caches what it finds. The evicting
 * thread waits for that read to finish.
 */
@Component
public class CatalogCache {
    public static final Duration TIME_TO_LIVE = Duration.ofMinutes(60);

    private record Entry(Object value, Instant expiresAt, Supplier<?> loader) {}

    /** A cached key and the minutes until it expires (diagnostics). */
    public record CachedKey(String key, long expiresInMinutes) {}

    private final Map<String, Entry> entries = new ConcurrentHashMap<>();
    private final FakeClock clock;

    public CatalogCache(FakeClock clock) {
        this.clock = clock;
    }

    /** Returns the cached value of the key, or loads, caches and returns it. */
    @SuppressWarnings("unchecked")
    public <T> T getOrLoad(String key, Supplier<T> loader) {
        Entry entry = entries.get(key);
        if (entry != null && clock.now().isBefore(entry.expiresAt())) {
            CacheActivity.record(key, "HIT");
            System.out.println("[cache] HIT  " + key);
            return (T) entry.value();
        }
        CacheActivity.record(key, "MISS");
        T value = loader.get();
        entries.put(key, new Entry(value, clock.now().plus(TIME_TO_LIVE), loader));
        System.out.println("[cache] MISS " + key + ": loaded " + describe(value) + ", cached for 60 minutes");
        return value;
    }

    /** Removes one key (if cached). */
    public void evict(String key) {
        remove(List.of(key));
    }

    /** Removes every key that starts with the prefix ("" removes everything). */
    public void evictByPrefix(String prefix) {
        List<String> keys = new ArrayList<>();
        for (String key : entries.keySet()) {
            if (key.startsWith(prefix)) keys.add(key);
        }
        System.out.println("[cache] EVICT keys starting with \"" + prefix + "\": " + keys.size() + " cached");
        remove(keys);
    }

    /** The cached keys, sorted (diagnostics). */
    public List<CachedKey> keys() {
        Instant now = clock.now();
        return entries.entrySet().stream()
                .filter(e -> now.isBefore(e.getValue().expiresAt()))
                .map(e -> new CachedKey(e.getKey(), Duration.between(now, e.getValue().expiresAt()).toMinutes()))
                .sorted((a, b) -> a.key().compareTo(b.key()))
                .toList();
    }

    private void remove(Collection<String> keys) {
        for (String key : keys) {
            Entry removed = entries.remove(key);
            CacheActivity.record(key, "EVICT");
            System.out.println("[cache] EVICT " + key + (removed == null ? " (was not cached)" : ""));
            if (removed != null && CacheActivity.simulatingConcurrentReader()) {
                concurrentRead(key, removed.loader());
            }
        }
    }

    private void concurrentRead(String key, Supplier<?> loader) {
        CacheActivity.record(key, "CONCURRENT_READ");
        Thread reader = new Thread(() -> {
            try {
                Object value = getOrLoad(key, loader);
                System.out.println("[concurrent reader] a storefront request read " + key
                        + " right after the eviction and cached " + describe(value));
            } catch (RuntimeException e) {
                System.out.println("[concurrent reader] reading " + key + " failed: " + e);
            }
        }, "concurrent-storefront-reader");
        reader.start();
        try {
            reader.join(3000);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    private static String describe(Object value) {
        if (value instanceof List<?> list) {
            return list.size() == 1 ? "[" + list.get(0) + "]" : list.size() + " products";
        }
        return String.valueOf(value);
    }
}
