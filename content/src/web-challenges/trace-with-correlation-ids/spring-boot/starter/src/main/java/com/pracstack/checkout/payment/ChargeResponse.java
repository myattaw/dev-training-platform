package com.pracstack.checkout.payment;

/** The payment service's answer: status APPROVED or DECLINED, and the reason of a decline. */
public record ChargeResponse(String orderRef, String status, String reason) {
}
