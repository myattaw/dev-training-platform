package com.pracstack.accounts.web;

/** Answered with 404 {@code { "detail": "Account not found." }}. */
public class AccountNotFoundException extends RuntimeException {
    public AccountNotFoundException() {
        super("Account not found.");
    }
}
