package com.pracstack.payments.service;

import com.pracstack.payments.web.PaymentRequest;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;

/**
 * A fingerprint of a request body: the SHA-256 (hex) of its fields. Two
 * requests have the same fingerprint exactly when orderId, amount, currency and
 * cardToken are equal (amount compared as sent: "25.00" and "25.0" differ).
 */
public final class RequestFingerprint {
    private RequestFingerprint() {
    }

    public static String of(PaymentRequest request) {
        String canonical = String.join("\n",
                request.orderId(), request.amount(), request.currency(), request.cardToken());
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(canonical.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
