package com.pracstack.billing.invoicing;

import java.math.BigDecimal;

/** One line to price: quantity, unit price (exact, at most 2 decimals) and tax rate (0.0825 = 8.25%). */
public record LineInput(int quantity, BigDecimal unitPrice, BigDecimal taxRate) {
}
