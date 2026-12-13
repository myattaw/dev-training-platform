package com.pracstack.accounts.web;

/** Answered with 403 {@code { "detail": "Only administrators can do this." }}. */
public class AdminOnlyException extends RuntimeException {
    public AdminOnlyException() {
        super("Only administrators can do this.");
    }
}
