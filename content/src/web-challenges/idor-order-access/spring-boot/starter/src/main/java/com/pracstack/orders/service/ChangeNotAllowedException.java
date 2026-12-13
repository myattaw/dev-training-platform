package com.pracstack.orders.service;

/**
 * Answered with 403 {@code { "detail": message }} (see ApiExceptionHandler): the caller
 * may see the order but is not allowed to change it.
 */
public class ChangeNotAllowedException extends RuntimeException {
    public ChangeNotAllowedException(String message) {
        super(message);
    }
}
