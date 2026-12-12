package com.pracstack.checkout.service;

/** No product with this id (answered with 404). Thrown inside a transaction, it rolls it back. */
public class UnknownProductException extends RuntimeException {
    private final long productId;

    public UnknownProductException(long productId) {
        super("Unknown product.");
        this.productId = productId;
    }

    public long productId() {
        return productId;
    }
}
