package com.pracstack.bank.web;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** The body of {@code POST /api/transfers}. */
public record TransferRequest(Long fromAccountId, Long toAccountId, BigDecimal amount) {
    /** Field errors; empty when the request is valid. */
    public Map<String, List<String>> validate() {
        Map<String, List<String>> errors = new LinkedHashMap<>();
        if (fromAccountId == null) errors.put("fromAccountId", List.of("Required."));
        if (toAccountId == null) errors.put("toAccountId", List.of("Required."));
        if (fromAccountId != null && fromAccountId.equals(toAccountId)) {
            errors.put("toAccountId", List.of("Must be a different account."));
        }
        if (amount == null || amount.signum() <= 0 || amount.stripTrailingZeros().scale() > 2
                || amount.compareTo(new BigDecimal("1000000")) > 0) {
            errors.put("amount", List.of("Must be a positive amount with at most 2 decimal places, up to 1,000,000."));
        }
        return errors;
    }
}
