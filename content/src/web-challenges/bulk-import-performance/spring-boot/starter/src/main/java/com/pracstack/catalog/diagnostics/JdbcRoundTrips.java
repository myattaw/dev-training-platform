package com.pracstack.catalog.diagnostics;

import java.util.concurrent.atomic.AtomicInteger;

/**
 * Counts what the application sends to the database (diagnostics, provided).
 *
 * <ul>
 *   <li>{@code statements}: SQL statements executed one at a time (execute, executeQuery,
 *       executeUpdate): one round trip each;</li>
 *   <li>{@code batches}: JDBC batches (executeBatch): one round trip for all of their rows;</li>
 *   <li>{@code batchedRows}: rows added to batches (addBatch): no round trip of their own;</li>
 *   <li>{@code commits}: commits and rollbacks: one round trip each.</li>
 * </ul>
 */
public final class JdbcRoundTrips {
    private static final AtomicInteger STATEMENTS = new AtomicInteger();
    private static final AtomicInteger BATCHES = new AtomicInteger();
    private static final AtomicInteger BATCHED_ROWS = new AtomicInteger();
    private static final AtomicInteger COMMITS = new AtomicInteger();

    private JdbcRoundTrips() {}

    /** The counts at one moment; {@code queries()} is the number of database round trips. */
    public record Snapshot(int statements, int batches, int batchedRows, int commits) {
        public int queries() {
            return statements + batches + commits;
        }
    }

    static void statement() {
        STATEMENTS.incrementAndGet();
    }

    static void batch() {
        BATCHES.incrementAndGet();
    }

    static void batchedRow() {
        BATCHED_ROWS.incrementAndGet();
    }

    static void commit() {
        COMMITS.incrementAndGet();
    }

    static void reset() {
        STATEMENTS.set(0);
        BATCHES.set(0);
        BATCHED_ROWS.set(0);
        COMMITS.set(0);
    }

    static Snapshot snapshot() {
        return new Snapshot(STATEMENTS.get(), BATCHES.get(), BATCHED_ROWS.get(), COMMITS.get());
    }
}
