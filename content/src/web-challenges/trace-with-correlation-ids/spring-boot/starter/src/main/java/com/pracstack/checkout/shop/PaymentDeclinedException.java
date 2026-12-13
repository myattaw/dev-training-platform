package com.pracstack.checkout.shop;

/** The payment service declined the charge (answered with 402). */
public class PaymentDeclinedException extends RuntimeException {
    private final String reason;

    public PaymentDeclinedException(String reason) {
        super("The payment was declined (" + reason + ").");
        this.reason = reason;
    }

    public String reason() {
        return reason;
    }
}
