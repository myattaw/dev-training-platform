package com.pracstack.checkout.payment;

/** The payment service could not be reached or answered with an error (answered with 502). */
public class PaymentUnavailableException extends RuntimeException {
    public PaymentUnavailableException(String message) {
        super(message);
    }
}
