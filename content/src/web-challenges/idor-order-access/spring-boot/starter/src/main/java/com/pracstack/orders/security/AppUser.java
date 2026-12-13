package com.pracstack.orders.security;

/**
 * The signed-in user. Roles: {@code customer} (sees and changes only their own
 * orders) or {@code support} (reads every order, changes none).
 */
public record AppUser(String username, String role) {
    /** Request attribute under which BearerTokenInterceptor stores the user. */
    public static final String REQUEST_ATTRIBUTE = "com.pracstack.orders.currentUser";

    public boolean isSupport() {
        return "support".equals(role);
    }
}
