package com.pracstack.checkout.service;

/** Not enough stock (answered with 409). Thrown inside a transaction, it rolls it back. */
public class OutOfStockException extends RuntimeException {
    private final long productId;

    public OutOfStockException(long productId) {
        super("Not enough stock.");
        this.productId = productId;
    }

    public long productId() {
        return productId;
    }
}
