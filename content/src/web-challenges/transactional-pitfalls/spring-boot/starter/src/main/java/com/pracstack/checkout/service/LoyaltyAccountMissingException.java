package com.pracstack.checkout.service;

/** The customer has no loyalty account. */
public class LoyaltyAccountMissingException extends RuntimeException {
    public LoyaltyAccountMissingException(String customerId) {
        super("No loyalty account for customer " + customerId);
    }
}
