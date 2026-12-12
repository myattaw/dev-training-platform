package com.pracstack.payments.service;

import java.util.Map;

/** The HTTP status and JSON body the controller sends. */
public record PaymentResponse(int status, Object body) {
    /** A response with the body { "error": message }. */
    public static PaymentResponse error(int status, String message) {
        return new PaymentResponse(status, Map.of("error", message));
    }
}
