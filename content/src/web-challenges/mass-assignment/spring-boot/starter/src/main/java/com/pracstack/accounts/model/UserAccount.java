package com.pracstack.accounts.model;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * A customer account. Profile fields (display name, email, phone, marketing opt-in)
 * belong to the customer. The role, credit limit, balance and email verification are
 * set by administrators, payments and the verification email: never by the customer.
 *
 * The setters validate their value and throw InvalidFieldException (400).
 */
@Entity
@Table(name = "user_accounts")
public class UserAccount {
    public static final Set<String> ROLES = Set.of("customer", "admin");
    private static final Pattern EMAIL = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");

    @Id
    private Long id;

    private String username;
    private String displayName;
    private String email;
    private String phone;
    private boolean marketingOptIn;
    private String role;
    private long creditLimitCents;
    private long balanceCents;
    private boolean emailVerified;

    protected UserAccount() {}

    public Long getId() {
        return id;
    }

    public String getUsername() {
        return username;
    }

    /* ---------- Profile: changed by the customer ---------- */

    public String getDisplayName() {
        return displayName;
    }

    public void setDisplayName(String displayName) {
        String value = displayName == null ? "" : displayName.strip();
        if (value.isEmpty() || value.length() > 60) {
            throw new InvalidFieldException("displayName", "Enter a display name of 1 to 60 characters.");
        }
        this.displayName = value;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        String value = email == null ? "" : email.strip();
        if (value.length() > 254 || !EMAIL.matcher(value).matches()) {
            throw new InvalidFieldException("email", "Enter a valid email address.");
        }
        this.email = value;
    }

    public String getPhone() {
        return phone;
    }

    /** An empty phone number removes it. */
    public void setPhone(String phone) {
        String value = phone == null ? "" : phone.strip();
        if (value.length() > 30) {
            throw new InvalidFieldException("phone", "Enter a phone number of at most 30 characters.");
        }
        this.phone = value.isEmpty() ? null : value;
    }

    public boolean isMarketingOptIn() {
        return marketingOptIn;
    }

    public void setMarketingOptIn(boolean marketingOptIn) {
        this.marketingOptIn = marketingOptIn;
    }

    /* ---------- Privileged: never changed by the customer ---------- */

    public String getRole() {
        return role;
    }

    /** Administrators only. */
    public void setRole(String role) {
        if (role == null || !ROLES.contains(role)) {
            throw new InvalidFieldException("role", "Role must be one of " + ROLES + ".");
        }
        this.role = role;
    }

    public long getCreditLimitCents() {
        return creditLimitCents;
    }

    /** Administrators only. */
    public void setCreditLimitCents(long creditLimitCents) {
        if (creditLimitCents < 0 || creditLimitCents > 10_000_000) {
            throw new InvalidFieldException("creditLimitCents", "Credit limit must be 0 to 10000000 cents.");
        }
        this.creditLimitCents = creditLimitCents;
    }

    public long getBalanceCents() {
        return balanceCents;
    }

    /** Payments only (not part of this API). */
    public void setBalanceCents(long balanceCents) {
        this.balanceCents = balanceCents;
    }

    public boolean isEmailVerified() {
        return emailVerified;
    }

    /** The verification email only (not part of this API). */
    public void setEmailVerified(boolean emailVerified) {
        this.emailVerified = emailVerified;
    }
}
