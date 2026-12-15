package com.pracstack.orders.security;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.Optional;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

/**
 * Authentication (provided, already correct): reads {@code Authorization: Bearer <token>},
 * answers 401 for a missing or unknown token, and otherwise stores the user as the
 * request attribute {@link AppUser#REQUEST_ATTRIBUTE}. Controllers receive it with
 * {@code @RequestAttribute(AppUser.REQUEST_ATTRIBUTE) AppUser user}.
 *
 * Authentication answers "who is calling?". Whether that user may see or change a
 * particular order (object-level authorization) is decided in OrderAccess and
 * OrderController: that is the part with the bug.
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
        Optional<AppUser> user = bearerToken(request.getHeader(HttpHeaders.AUTHORIZATION))
                .flatMap(identities::findByToken);
        if (user.isEmpty()) {
            System.out.println("AUTH 401 " + request.getMethod() + " " + request.getRequestURI());
            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            response.setHeader(HttpHeaders.WWW_AUTHENTICATE, "Bearer");
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.getWriter().write("{\"detail\":\"A valid bearer token is required.\"}");
            return false;
        }
        System.out.println("AUTH " + user.get().username() + " (" + user.get().role() + ") "
                + request.getMethod() + " " + request.getRequestURI()
                + (request.getQueryString() == null ? "" : "?" + request.getQueryString()));
        request.setAttribute(AppUser.REQUEST_ATTRIBUTE, user.get());
        return true;
    }

    /** The token of "Bearer <token>" (scheme in any letter case), or empty. */
    private static Optional<String> bearerToken(String header) {
        if (header == null) return Optional.empty();
        int space = header.indexOf(' ');
        if (space <= 0 || !header.substring(0, space).equalsIgnoreCase("Bearer")) return Optional.empty();
        String token = header.substring(space + 1).trim();
        return token.isEmpty() ? Optional.empty() : Optional.of(token);
    }
}
