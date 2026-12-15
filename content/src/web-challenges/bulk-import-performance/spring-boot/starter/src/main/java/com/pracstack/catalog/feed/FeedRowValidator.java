package com.pracstack.catalog.feed;

import java.math.BigDecimal;

/** The import rules for one row (provided). */
public final class FeedRowValidator {
    private FeedRowValidator() {}

    /**
     * A row is valid when its SKU is not blank and has at most 40 characters, its
     * name is not blank and has at most 120 characters (after trimming), its unit
     * price is 0 or more, and its stock is 0 or more.
     */
    public static boolean isValid(FeedRow row) {
        return row.sku() != null && !row.sku().isBlank() && row.sku().length() <= 40
                && row.name() != null && !row.name().isBlank() && row.name().strip().length() <= 120
                && row.unitPrice() != null && row.unitPrice().compareTo(BigDecimal.ZERO) >= 0
                && row.stock() >= 0;
    }
}
