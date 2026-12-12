package com.pracstack.checkout.service;

/** A product has less stock than the order needs (answered with 409). */
public class OutOfStockException extends RuntimeException {
    private final long productId;

    public OutOfStockException(long productId) {
        super("Not enough stock for product " + productId);
        this.productId = productId;
    }

    public long productId() {
        return productId;
    }
}
