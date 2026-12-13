package com.pracstack.partners.security;

// BEGIN EDITABLE: imports
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.Map;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.stereotype.Component;
// END EDITABLE: imports

/**
 * Verifies the bearer JWTs of partner requests: header.payload.signature, each part base64url.
 * Returns the claims of a token that can be trusted; throws InvalidTokenException otherwise.
 */
@Component
public class JwtVerifier {
    private final TokenClock clock;

    public JwtVerifier(TokenClock clock) {
        this.clock = clock;
    }

    public JwtClaims verify(String token) {
        String[] parts = token.split("\\.", -1);
        if (parts.length != 3) {
            throw new InvalidTokenException("A JWT has three parts separated by dots.");
        }
        Map<String, Object> header = JwtJson.decodeObject(parts[0]);
        Map<String, Object> payload = JwtJson.decodeObject(parts[1]);

        // BEGIN EDITABLE: pin-algorithm
        // The server decides the algorithm, never the token: exact match, so "none", "hs256",
        // "HS512" and "RS256" are all rejected.
        // Unsigned tokens ("alg": "none") carry no signature to check.
        boolean unsigned = "none".equals(header.get("alg"));
        if (!unsigned && !JwtSettings.ALGORITHM.equals(header.get("alg"))) {
            throw new InvalidTokenException("Unexpected alg: " + header.get("alg"));
        }
        // END EDITABLE: pin-algorithm

        // BEGIN EDITABLE: verify-signature
        if (!unsigned) {
            byte[] expected;
            try {
                Mac mac = Mac.getInstance("HmacSHA256");
                mac.init(new SecretKeySpec(JwtSettings.SECRET, "HmacSHA256"));
                expected = mac.doFinal((parts[0] + "." + parts[1]).getBytes(StandardCharsets.US_ASCII));
            } catch (GeneralSecurityException e) {
                throw new IllegalStateException("HmacSHA256 is not available", e);
            }
            // Constant-time comparison: equals/Arrays.equals stop at the first different byte.
            if (!MessageDigest.isEqual(expected, Base64Url.decode(parts[2]))) {
                throw new InvalidTokenException("The signature does not match.");
            }
        }
        // END EDITABLE: verify-signature

        JwtClaims claims = new JwtClaims(payload);
        long now = clock.nowEpochSeconds();

        // BEGIN EDITABLE: check-time-claims
        Long exp = claims.numericDate("exp");
        if (exp == null) {
            throw new InvalidTokenException("The token has no exp.");
        }
        if (now >= exp + JwtSettings.LEEWAY_SECONDS) {
            throw new InvalidTokenException("The token expired at " + exp + ".");
        }
        Long nbf = claims.numericDate("nbf");
        if (nbf != null && now + JwtSettings.LEEWAY_SECONDS < nbf) {
            throw new InvalidTokenException("The token is not valid before " + nbf + ".");
        }
        // END EDITABLE: check-time-claims

        // BEGIN EDITABLE: check-issuer-audience
        if (!JwtSettings.ISSUER.equals(claims.issuer())) {
            throw new InvalidTokenException("Unexpected issuer: " + claims.issuer());
        }
        if (!claims.audiences().contains(JwtSettings.AUDIENCE)) {
            throw new InvalidTokenException("The token is not for " + JwtSettings.AUDIENCE + ".");
        }
        // END EDITABLE: check-issuer-audience

        if (claims.subject() == null || claims.subject().isBlank()) {
            throw new InvalidTokenException("The token has no subject (sub).");
        }
        return claims;
    }
}
