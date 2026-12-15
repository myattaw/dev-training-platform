package com.pracstack.checkout.payment;

/** The card was declined. A checked exception: callers must handle or declare it. */
public class PaymentDeclinedException extends Exception {
    private final String reason;

    public PaymentDeclinedException(String reason) {
        super("Payment declined: " + reason);
        this.reason = reason;
    }

    /** "card-declined" or "insufficient-funds". */
    public String reason() {
        return reason;
    }
}
