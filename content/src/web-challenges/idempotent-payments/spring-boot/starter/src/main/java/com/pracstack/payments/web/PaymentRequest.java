package com.pracstack.payments.web;

/** The body of POST /api/payments. amount is a decimal string such as "25.00". */
public record PaymentRequest(String orderId, String amount, String currency, String cardToken) {
}
