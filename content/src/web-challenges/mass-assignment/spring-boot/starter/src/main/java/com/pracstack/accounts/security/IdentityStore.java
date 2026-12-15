package com.pracstack.accounts.security;

import java.util.Map;
import java.util.Optional;
import org.springframework.stereotype.Component;

/**
 * Test identities for the sandbox: fixed bearer tokens mapped to usernames. There
 * is no real identity provider and there are no real credentials. Tokens are
 * case-sensitive. The user's role is read from their account on every request.
 */
@Component
public class IdentityStore {
    private final Map<String, String> usernameByToken = Map.of(
            "test-token-nora", "nora",
            "test-token-omar", "omar",
            "test-token-pia", "pia",
            "test-token-rhea", "rhea",
            "test-token-quinn", "quinn",
            "test-token-theo", "theo",
            "test-token-uma", "uma",
            "test-token-vera", "vera");

    /** The username a token belongs to, or empty for an unknown token. */
    public Optional<String> usernameFor(String token) {
        return token == null ? Optional.empty() : Optional.ofNullable(usernameByToken.get(token));
    }
}
