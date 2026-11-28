package com.pracstack.expenses.security;

// BEGIN EDITABLE: imports
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.Optional;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;
// END EDITABLE: imports

/**
 * Authenticates requests from their {@code Authorization: Bearer <token>} header.
 * Registered in WebConfig for /api/** except /api/health (provided).
 */
@Component
public class BearerTokenInterceptor implements HandlerInterceptor {
    private final IdentityStore identities;

    public BearerTokenInterceptor(IdentityStore identities) {
        this.identities = identities;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler)
            throws Exception {
        // BEGIN EDITABLE: authenticate
        Optional<AppUser> user = Optional.ofNullable(request.getHeader(HttpHeaders.AUTHORIZATION))
                .filter(h -> h.startsWith("Bearer "))
                .map(h -> h.substring("Bearer ".length()).trim())
                .flatMap(identities::findByToken);
        if (user.isEmpty()) {
            // 401: the server does not know who is calling (not 403, which means "known, but no").
            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            response.setHeader(HttpHeaders.WWW_AUTHENTICATE, "Bearer");
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.getWriter().write("{\"error\":\"A valid bearer token is required.\"}");
            return false;
        }
        request.setAttribute(AppUser.REQUEST_ATTRIBUTE, user.get());
        return true;
        // END EDITABLE: authenticate
    }
}
