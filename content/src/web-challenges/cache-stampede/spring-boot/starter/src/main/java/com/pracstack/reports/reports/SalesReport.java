package com.pracstack.reports.reports;

import java.math.BigDecimal;

/** The sales report of one region, as computed at {@code generatedAt} (cache clock time). */
public record SalesReport(String region, long orders, BigDecimal totalSales, String generatedAt) {}
