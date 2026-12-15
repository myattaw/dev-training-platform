package com.pracstack.payments.web;

import com.pracstack.payments.model.Payment;

/** A payment as JSON: amount is a string with two decimals, e.g. "25.00". */
public record PaymentView(
        long id,
        String orderId,
        String amount,
        String currency,
        String status,
        String processorReference,
        String declineReason) {

    public static PaymentView of(Payment payment) {
        return new PaymentView(
                payment.getId(),
                payment.getOrderId(),
                payment.getAmount().setScale(2).toPlainString(),
                payment.getCurrency(),
                payment.getStatus(),
                payment.getProcessorReference(),
                payment.getDeclineReason());
    }
}
