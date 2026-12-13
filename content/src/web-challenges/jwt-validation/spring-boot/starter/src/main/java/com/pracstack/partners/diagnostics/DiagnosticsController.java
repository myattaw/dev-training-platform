package com.pracstack.partners.diagnostics;

import com.pracstack.partners.security.JwtSettings;
import com.pracstack.partners.security.TokenClock;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * GET /api/_diagnostics/jwt-settings (read-only, no token needed): what the API accepts, the
 * sandbox clock, and sample tokens to paste into an Authorization header in the HTTP client.
 */
@RestController
@RequestMapping("/api/_diagnostics")
public class DiagnosticsController {
    private final TokenClock clock;

    public DiagnosticsController(TokenClock clock) {
        this.clock = clock;
    }

    @GetMapping("/jwt-settings")
    public Map<String, Object> jwtSettings() {
        Map<String, Object> samples = new LinkedHashMap<>();
        // Signed with the shared secret, issuer and audience right, not expired
        samples.put("valid", "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmV4YW1wbGUiLCJhdWQiOiJwYXJ0bmVyLW9yZGVycy1hcGkiLCJzdWIiOiJwYXJ0bmVyLWFjbWUiLCJuYW1lIjoiQWNtZSBSZXRhaWwiLCJpYXQiOjE3OTg3NjE1NDAsImV4cCI6MTc5ODc2NTIwMH0.I6ioXYQYgva7VvkqSbNmGgoTMfjrvgAHts5EhKB3Q5U");
        // alg "none" and no signature
        samples.put("algNone", "eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmV4YW1wbGUiLCJhdWQiOiJwYXJ0bmVyLW9yZGVycy1hcGkiLCJzdWIiOiJwYXJ0bmVyLWFjbWUiLCJuYW1lIjoiQWNtZSBSZXRhaWwiLCJpYXQiOjE3OTg3NjE1NDAsImV4cCI6MTc5ODc2NTIwMH0.");
        // Signed with a different secret
        samples.put("wrongSignature", "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmV4YW1wbGUiLCJhdWQiOiJwYXJ0bmVyLW9yZGVycy1hcGkiLCJzdWIiOiJwYXJ0bmVyLWFjbWUiLCJuYW1lIjoiQWNtZSBSZXRhaWwiLCJpYXQiOjE3OTg3NjE1NDAsImV4cCI6MTc5ODc2NTIwMH0.64NG7TiMS_1dCdzTDBe09iizRfeZ9KRRnlJf9p6nltk");
        // exp one hour before the sandbox clock
        samples.put("expired", "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmV4YW1wbGUiLCJhdWQiOiJwYXJ0bmVyLW9yZGVycy1hcGkiLCJzdWIiOiJwYXJ0bmVyLWFjbWUiLCJuYW1lIjoiQWNtZSBSZXRhaWwiLCJpYXQiOjE3OTg3NTQ0MDAsImV4cCI6MTc5ODc1ODAwMH0.0E620wn9vjC5JlnwHsr7ftcSv0E4H5GSsjHOM9r-0ss");
        // aud "billing-api"
        samples.put("wrongAudience", "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL2F1dGgubm9ydGh3aW5kLmV4YW1wbGUiLCJhdWQiOiJiaWxsaW5nLWFwaSIsInN1YiI6InBhcnRuZXItYWNtZSIsIm5hbWUiOiJBY21lIFJldGFpbCIsImlhdCI6MTc5ODc2MTU0MCwiZXhwIjoxNzk4NzY1MjAwfQ.QdALpQi5XTFAqRSGl72_YFuZcNQKqaVz9fPLiefk0M8");
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("algorithm", JwtSettings.ALGORITHM);
        body.put("issuer", JwtSettings.ISSUER);
        body.put("audience", JwtSettings.AUDIENCE);
        body.put("leewaySeconds", JwtSettings.LEEWAY_SECONDS);
        body.put("now", clock.nowEpochSeconds());
        body.put("nowIso", Instant.ofEpochSecond(clock.nowEpochSeconds()).toString());
        body.put("sampleTokens", samples);
        return body;
    }
}
