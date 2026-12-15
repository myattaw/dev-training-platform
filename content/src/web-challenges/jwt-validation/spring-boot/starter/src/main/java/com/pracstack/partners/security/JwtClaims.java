package com.pracstack.partners.security;

import java.util.List;
import java.util.Map;

/** The claims of a token's payload, with typed getters. */
public final class JwtClaims {
    /** Request attribute holding the verified claims of the current request. */
    public static final String REQUEST_ATTRIBUTE = "com.pracstack.partners.jwtClaims";

    private final Map<String, Object> claims;

    public JwtClaims(Map<String, Object> claims) {
        this.claims = Map.copyOf(claims);
    }

    /** A string claim, or null when it is missing or not a string. */
    public String string(String name) {
        return claims.get(name) instanceof String s ? s : null;
    }

    /**
     * A NumericDate claim (exp, nbf, iat) in seconds since the epoch, or null when it is missing.
     * Throws InvalidTokenException when it is present but not a number.
     */
    public Long numericDate(String name) {
        Object value = claims.get(name);
        if (value == null) return null;
        if (value instanceof Number n) return n.longValue();
        throw new InvalidTokenException("Claim " + name + " is not a number.");
    }

    /** The "aud" claim as a list: empty when missing, one element for a string, the strings of an array. */
    public List<String> audiences() {
        Object aud = claims.get("aud");
        if (aud instanceof String s) return List.of(s);
        if (aud instanceof List<?> list) {
            return list.stream().filter(String.class::isInstance).map(String.class::cast).toList();
        }
        return List.of();
    }

    public String issuer() {
        return string("iss");
    }

    public String subject() {
        return string("sub");
    }

    public String name() {
        return string("name");
    }
}
