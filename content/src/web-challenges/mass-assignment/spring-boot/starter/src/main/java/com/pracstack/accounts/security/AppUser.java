package com.pracstack.accounts.security;

/**
 * The signed-in user, with the role stored on their account in the database
 * ({@code customer} or {@code admin}): whoever changes that column changes what
 * the user may do.
 */
public record AppUser(long accountId, String username, String role) {
    /** Request attribute under which BearerTokenInterceptor stores the user. */
    public static final String REQUEST_ATTRIBUTE = "com.pracstack.accounts.currentUser";

    public boolean isAdmin() {
        return "admin".equals(role);
    }
}
