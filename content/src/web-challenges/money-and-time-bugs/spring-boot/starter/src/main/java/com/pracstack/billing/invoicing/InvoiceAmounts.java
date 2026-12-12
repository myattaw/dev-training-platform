package com.pracstack.billing.invoicing;

import java.math.BigDecimal;
import java.util.List;

/** The amounts of an invoice: one LineAmounts per line (same order), subtotal, tax total and total. */
public record InvoiceAmounts(List<LineAmounts> lines, BigDecimal subtotal, BigDecimal taxTotal, BigDecimal total) {
}
