package com.pracstack.orders.service;

/** Answered with 404 {@code { "detail": "Order not found." }} (see ApiExceptionHandler). */
public class OrderNotFoundException extends RuntimeException {
    public OrderNotFoundException() {
        super("Order not found.");
    }
}
