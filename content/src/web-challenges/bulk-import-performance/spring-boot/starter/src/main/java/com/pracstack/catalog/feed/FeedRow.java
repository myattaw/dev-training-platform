package com.pracstack.catalog.feed;

import java.math.BigDecimal;

/** One row of a supplier feed, as received (it may be invalid). */
public record FeedRow(String sku, String name, BigDecimal unitPrice, int stock) {}
