package com.pracstack.checkout.shop;

/** A paid order: { "orderRef", "status": "PAID", "currency", "amount", "amountMinor" }. */
public record CheckoutResult(String orderRef, String status, String currency, String amount, long amountMinor) {
}
