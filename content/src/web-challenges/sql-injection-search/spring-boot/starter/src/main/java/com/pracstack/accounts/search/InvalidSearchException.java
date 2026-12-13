package com.pracstack.accounts.search;

/** An invalid search request: the controller answers 400 with { "error": message }. */
public class InvalidSearchException extends RuntimeException {
    public InvalidSearchException(String message) {
        super(message);
    }
}
