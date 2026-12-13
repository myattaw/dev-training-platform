package com.pracstack.partners.security;

/** Reads the token from an {@code Authorization: Bearer <token>} header value. */
public final class BearerToken {
    private BearerToken() {}

    /** The token, or InvalidTokenException when the header is not "Bearer" followed by a token. */
    public static String fromHeader(String header) {
        String[] parts = header.trim().split("\\s+", 2);
        if (parts.length != 2 || !parts[0].equalsIgnoreCase("Bearer") || parts[1].isBlank()) {
            throw new InvalidTokenException("The Authorization header is not \"Bearer <token>\".");
        }
        return parts[1].trim();
    }
}
