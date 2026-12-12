package com.pracstack.checkout.payment;

/** The payment gateway's answer: approved with a reference, or declined. */
public record PaymentResult(boolean approved, String reference) {
    public static PaymentResult approved(String reference) {
        return new PaymentResult(true, reference);
    }

    public static PaymentResult declined() {
        return new PaymentResult(false, null);
    }
}
