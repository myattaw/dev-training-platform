package com.pracstack.shop.mail;

/** The mail server refused or did not answer. Nothing was sent. */
public class MailDeliveryException extends RuntimeException {
    public MailDeliveryException(String message) {
        super(message);
    }
}
