package com.pracstack.checkout.diagnostics;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * Diagnostics (provided, read-only): the physical database transactions that
 * ended during the current request ("commit" or "rollback", in order), and a
 * summary of the last request. Requests are handled one at a time in the sandbox.
 */
@Component
public class TransactionLog {
    private final List<String> current = new ArrayList<>();
    private Map<String, Object> lastRequest = Map.of("message", "No request yet.");

    synchronized void reset() {
        current.clear();
    }

    synchronized void record(String outcome) {
        current.add(outcome);
    }

    synchronized void finish(String method, String path, int status) {
        long committed = current.stream().filter("commit"::equals).count();
        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("method", method);
        summary.put("path", path);
        summary.put("status", status);
        summary.put("transactions", List.copyOf(current));
        summary.put("committed", committed);
        summary.put("rolledBack", current.size() - committed);
        lastRequest = summary;
    }

    public synchronized Map<String, Object> lastRequest() {
        return lastRequest;
    }
}
