package com.pracstack.billing.invoicing;

import java.math.BigDecimal;

/** The amounts of one line: net = unit price x quantity, tax, total = net + tax. */
public record LineAmounts(BigDecimal net, BigDecimal tax, BigDecimal total) {
}
