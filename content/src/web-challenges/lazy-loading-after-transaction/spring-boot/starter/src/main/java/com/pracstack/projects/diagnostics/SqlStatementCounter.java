package com.pracstack.projects.diagnostics;

import org.hibernate.resource.jdbc.spi.StatementInspector;

/**
 * SQL diagnostics: Hibernate calls {@link #inspect} for every SQL statement it
 * prepares (queries, lazy loads, batch loads, count queries). Registered in
 * application.properties with
 * {@code spring.jpa.properties.hibernate.session_factory.statement_inspector}.
 *
 * The count is kept per thread: a request is handled on one thread from the
 * first query to the last byte of JSON, so the count is the request's own.
 */
public class SqlStatementCounter implements StatementInspector {
    private static final ThreadLocal<int[]> COUNT = ThreadLocal.withInitial(() -> new int[1]);

    @Override
    public String inspect(String sql) {
        COUNT.get()[0]++;
        return sql; // the statement is sent unchanged
    }

    public static void reset() {
        COUNT.get()[0] = 0;
    }

    public static int count() {
        return COUNT.get()[0];
    }
}
