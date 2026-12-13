package com.pracstack.checkout.payment;

/** The payment service's charge request: the amount in the currency's minor unit (cents; yen; fils). */
public record ChargeRequest(String orderRef, long amountMinor, String currency) {
}
