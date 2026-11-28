package com.pracstack.registration.validation;

/**
 * The email rule of this API, provided by PracStack (you do not write it).
 *
 * <p>An email is valid when it has exactly one {@code @} with at least one character
 * before it, no whitespace anywhere, and a domain (the part after {@code @}) that
 * contains a {@code .} but does not start or end with one. This is the API's own,
 * deliberately simple policy, not the full email standard. Call it on the
 * trimmed, lower-cased value.
 */
public final class EmailAddress {
    private EmailAddress() {}

    /** Whether {@code email} follows the rule above ({@code null} is not valid). */
    public static boolean isValid(String email) {
        if (email == null) return false;
        int at = email.indexOf('@');
        if (at <= 0 || at != email.lastIndexOf('@')) return false;
        for (int i = 0; i < email.length(); i++) {
            if (Character.isWhitespace(email.charAt(i))) return false;
        }
        String domain = email.substring(at + 1);
        return domain.contains(".") && !domain.startsWith(".") && !domain.endsWith(".");
    }

    /** The part before the {@code @} of a valid email ({@code "grace.hopper"} for grace.hopper@navy.example.com). */
    public static String localPart(String email) {
        return email.substring(0, email.indexOf('@'));
    }
}
