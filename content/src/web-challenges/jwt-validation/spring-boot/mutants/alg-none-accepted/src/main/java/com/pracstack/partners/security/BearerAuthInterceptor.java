package com.pracstack.partners.security;

// BEGIN EDITABLE: imports
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;
// END EDITABLE: imports

/**
 * Authenticates partner requests from their {@code Authorization: Bearer <jwt>} header.
 * Registered in WebConfig for /api/** except /api/health and /api/_diagnostics/**.
 */
@Component
public class BearerAuthInterceptor implements HandlerInterceptor {
    private static final Logger log = LoggerFactory.getLogger(BearerAuthInterceptor.class);
    private final JwtVerifier verifier;

    public BearerAuthInterceptor(JwtVerifier verifier) {
        this.verifier = verifier;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler)
            throws IOException {
        String authorization = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (authorization == null || authorization.isBlank()) {
            // RFC 6750, section 3.1: a request without credentials gets the challenge without an error code.
            unauthorized(response, "Bearer realm=\"partner-api\"", "A bearer token is required.");
            return false;
        }
        try {
            JwtClaims claims = verifier.verify(BearerToken.fromHeader(authorization));
            request.setAttribute(JwtClaims.REQUEST_ATTRIBUTE, claims);
            log.info("JWT accepted: sub={} {} {}", claims.subject(), request.getMethod(), request.getRequestURI());
            return true;
        } catch (InvalidTokenException e) {
            log.info("JWT rejected: {} ({} {})", e.getMessage(), request.getMethod(), request.getRequestURI());
            // BEGIN EDITABLE: invalid-token-challenge
            // RFC 6750, section 3.1: credentials were sent but cannot be used.
            unauthorized(response, "Bearer realm=\"partner-api\", error=\"invalid_token\"",
                    "The bearer token is not valid.");
            return false;
            // END EDITABLE: invalid-token-challenge
        }
    }

    /** 401 with the given WWW-Authenticate value and { "error": message }. */
    private static void unauthorized(HttpServletResponse response, String challenge, String message)
            throws IOException {
        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        response.setHeader(HttpHeaders.WWW_AUTHENTICATE, challenge);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.getWriter().write("{\"error\":\"" + message.replace("\"", "'") + "\"}");
    }
}
