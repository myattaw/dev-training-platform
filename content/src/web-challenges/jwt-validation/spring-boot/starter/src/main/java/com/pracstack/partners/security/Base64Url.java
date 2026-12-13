package com.pracstack.partners.security;

import java.util.Base64;
import java.util.regex.Pattern;

/** Base64url without padding, as JWTs use it (RFC 7515). */
public final class Base64Url {
    private static final Pattern ALPHABET = Pattern.compile("[A-Za-z0-9_-]*");

    private Base64Url() {}

    /** Decodes one part of a token. Throws InvalidTokenException for anything that is not unpadded base64url. */
    public static byte[] decode(String part) {
        if (part == null || !ALPHABET.matcher(part).matches()) {
            throw new InvalidTokenException("A token part is not base64url.");
        }
        try {
            return Base64.getUrlDecoder().decode(part);
        } catch (IllegalArgumentException e) {
            throw new InvalidTokenException("A token part is not base64url.");
        }
    }

    /** Encodes bytes as unpadded base64url. */
    public static String encode(byte[] bytes) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
