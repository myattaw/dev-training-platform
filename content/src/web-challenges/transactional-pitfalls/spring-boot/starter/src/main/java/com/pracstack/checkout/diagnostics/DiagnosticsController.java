package com.pracstack.checkout.diagnostics;

import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Diagnostics (provided, read-only). GET /api/_diagnostics/last-request:
 * { "method", "path", "status", "transactions": ["commit" | "rollback", ...],
 *   "committed", "rolledBack" } for the last request outside /api/_diagnostics.
 */
@RestController
public class DiagnosticsController {
    private final TransactionLog transactions;

    public DiagnosticsController(TransactionLog transactions) {
        this.transactions = transactions;
    }

    @GetMapping("/api/_diagnostics/last-request")
    public Map<String, Object> lastRequest() {
        return transactions.lastRequest();
    }
}
