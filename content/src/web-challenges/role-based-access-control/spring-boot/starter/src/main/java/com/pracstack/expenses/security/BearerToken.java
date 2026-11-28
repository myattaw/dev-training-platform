package com.pracstack.expenses.security;

import java.util.Optional;

/**
 * Reads the token out of an Authorization header. Provided by PracStack: the
 * assignment is about what to do with the token, not about string parsing.
 */
public final class BearerToken {
    private BearerToken() {}

    /**
     * The token of {@code Bearer <token>}: the scheme in any letter case, one
     * space, then a non-empty token (returned exactly as sent: tokens are
     * case-sensitive). Empty for anything else: no header ({@code null}), another
     * scheme ({@code Basic ...}), no scheme, or no token.
     */
    public static Optional<String> fromHeader(String header) {
        if (header == null) return Optional.empty();
        int space = header.indexOf(' ');
        if (space <= 0) return Optional.empty();
        String scheme = header.substring(0, space);
        String token = header.substring(space + 1).trim();
        return scheme.equalsIgnoreCase("Bearer") && !token.isEmpty() ? Optional.of(token) : Optional.empty();
    }
}
