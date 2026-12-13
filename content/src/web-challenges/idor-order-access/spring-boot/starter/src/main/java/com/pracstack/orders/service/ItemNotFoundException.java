package com.pracstack.orders.service;

/** Answered with 404 {@code { "detail": "Item not found." }} (see ApiExceptionHandler). */
public class ItemNotFoundException extends RuntimeException {
    public ItemNotFoundException() {
        super("Item not found.");
    }
}
