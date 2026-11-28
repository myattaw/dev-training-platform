package com.pracstack.expenses.security;

// BEGIN EDITABLE: imports
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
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
        // TODO (task "Authenticate every request"): a missing or invalid token is 401 with
        // `WWW-Authenticate: Bearer` (return false to stop). Otherwise store the user:
        // request.setAttribute(AppUser.REQUEST_ATTRIBUTE, user), and continue.
        return true;
        // END EDITABLE: authenticate
    }
}
