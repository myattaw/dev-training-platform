package com.pracstack.accounts.model;

/** A value that breaks a rule; answered with 400 {@code { "errors": { field: message } }}. */
public class InvalidFieldException extends RuntimeException {
    private final String field;

    public InvalidFieldException(String field, String message) {
        super(message);
        this.field = field;
    }

    /** The JSON name of the field, e.g. {@code displayName}. */
    public String getField() {
        return field;
    }
}
