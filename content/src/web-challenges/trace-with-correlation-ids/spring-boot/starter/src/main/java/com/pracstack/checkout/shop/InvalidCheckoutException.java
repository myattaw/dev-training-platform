package com.pracstack.checkout.shop;

/** The checkout request is invalid (answered with 400). */
public class InvalidCheckoutException extends RuntimeException {
    public InvalidCheckoutException(String message) {
        super(message);
    }
}
