package com.pracstack.partners.security;

// BEGIN EDITABLE: imports
import java.util.Map;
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
        // TODO (task "Pin the algorithm"): accept only the "alg" header value JwtSettings.ALGORITHM.
        // END EDITABLE: pin-algorithm

        // BEGIN EDITABLE: verify-signature
        // TODO (task "Verify the signature"): HMAC-SHA256 over "<header part>.<payload part>".
        // END EDITABLE: verify-signature

        JwtClaims claims = new JwtClaims(payload);
        long now = clock.nowEpochSeconds();

        // BEGIN EDITABLE: check-time-claims
        // TODO (task "Check exp and nbf"): expired or not-yet-valid tokens are rejected.
        // END EDITABLE: check-time-claims

        // BEGIN EDITABLE: check-issuer-audience
        // TODO (task "Check issuer and audience"): the token must come from our issuer, for this API.
        // END EDITABLE: check-issuer-audience

        if (claims.subject() == null || claims.subject().isBlank()) {
            throw new InvalidTokenException("The token has no subject (sub).");
        }
        return claims;
    }
}
