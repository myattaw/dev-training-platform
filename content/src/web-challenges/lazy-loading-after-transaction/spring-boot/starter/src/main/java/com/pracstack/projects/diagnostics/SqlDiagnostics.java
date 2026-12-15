package com.pracstack.projects.diagnostics;

import org.springframework.stereotype.Component;

/** Remembers how many SQL statements the last request ran (see SqlDiagnosticsFilter). */
@Component
public class SqlDiagnostics {
    public record LastRequest(String method, String path, int queries) {}

    private volatile LastRequest last;

    public void record(String method, String path, int queries) {
        last = new LastRequest(method, path, queries);
    }

    /** The last request outside /api/_diagnostics, or null before the first one. */
    public LastRequest last() {
        return last;
    }
}
