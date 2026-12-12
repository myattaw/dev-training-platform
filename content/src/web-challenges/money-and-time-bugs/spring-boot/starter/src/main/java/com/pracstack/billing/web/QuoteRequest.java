package com.pracstack.billing.web;

import java.util.List;

/** The body of POST /api/invoices/quote. Amounts and rates are decimal strings. */
public record QuoteRequest(List<Line> lines) {
    public record Line(String description, Integer quantity, String unitPrice, String taxRate) {
    }
}
