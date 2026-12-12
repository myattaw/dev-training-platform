package com.pracstack.checkout.service;

/** The order names a product that does not exist (answered with 404). */
public class UnknownProductException extends RuntimeException {
    private final long productId;

    public UnknownProductException(long productId) {
        super("Unknown product " + productId);
        this.productId = productId;
    }

    public long productId() {
        return productId;
    }
}
