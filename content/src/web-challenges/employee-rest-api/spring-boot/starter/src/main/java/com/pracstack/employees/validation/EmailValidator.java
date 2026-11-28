package com.pracstack.employees.validation;

/**
 * The email rule of this API, provided by PracStack (you do not write it).
 *
 * <p>An email is valid when it has exactly one {@code @}, at least one character
 * before and after it, and no whitespace anywhere. This is the API's own policy,
 * deliberately simple; it is not the full email standard. Call it on the
 * trimmed, lower-cased value.
 */
public final class EmailValidator {
    private EmailValidator() {}

    /** Whether {@code email} follows the rule above ({@code null} is not valid). */
    public static boolean isValid(String email) {
        if (email == null || email.isEmpty()) return false;
        for (int i = 0; i < email.length(); i++) {
            if (Character.isWhitespace(email.charAt(i))) return false;
        }
        int at = email.indexOf('@');
        return at > 0 && at == email.lastIndexOf('@') && at < email.length() - 1;
    }
}
