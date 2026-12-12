package com.pracstack.checkout.service;

/** The outcome of a checkout whose stock could be reserved: paid, or declined by the gateway. */
public sealed interface CheckoutResult {
    OrderView order();

    record Paid(OrderView order) implements CheckoutResult {}

    record Declined(OrderView order) implements CheckoutResult {}
}
