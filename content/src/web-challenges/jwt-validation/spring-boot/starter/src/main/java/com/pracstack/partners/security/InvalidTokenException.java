package com.pracstack.partners.security;

/** The bearer token cannot be trusted. The message says why (it is logged, not sent to the client). */
public class InvalidTokenException extends RuntimeException {
    public InvalidTokenException(String message) {
        super(message);
    }
}
