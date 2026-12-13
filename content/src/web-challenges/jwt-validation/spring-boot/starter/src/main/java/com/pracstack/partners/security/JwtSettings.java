package com.pracstack.partners.security;

import java.nio.charset.StandardCharsets;

/**
 * What the partner API accepts, agreed with the identity team. Tokens are issued by the
 * company's authorization server and signed with HMAC-SHA256 (HS256) using a shared secret.
 * (Sandbox values: a real secret comes from a secret store, never from source code.)
 */
public final class JwtSettings {
    /** The only accepted "alg" header value, exactly as written. */
    public static final String ALGORITHM = "HS256";
    /** The shared HMAC key, as bytes. */
    public static final byte[] SECRET =
            "partner-api-hs256-sandbox-secret-not-for-production".getBytes(StandardCharsets.UTF_8);
    /** The required "iss" claim. */
    public static final String ISSUER = "https://auth.northwind.example";
    /** This API's name: the "aud" claim (a string or an array) must contain it. */
    public static final String AUDIENCE = "partner-orders-api";
    /** Allowed clock difference between the authorization server and this API, for exp and nbf. */
    public static final long LEEWAY_SECONDS = 60;

    private JwtSettings() {}
}
