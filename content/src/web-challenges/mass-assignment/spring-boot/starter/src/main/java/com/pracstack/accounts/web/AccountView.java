package com.pracstack.accounts.web;

import com.pracstack.accounts.model.UserAccount;

/** JSON of an account (what the API returns; not what it accepts). */
public record AccountView(
        long id,
        String username,
        String displayName,
        String email,
        String phone,
        boolean marketingOptIn,
        String role,
        long creditLimitCents,
        long balanceCents,
        boolean emailVerified) {
    public static AccountView of(UserAccount a) {
        return new AccountView(
                a.getId(),
                a.getUsername(),
                a.getDisplayName(),
                a.getEmail(),
                a.getPhone(),
                a.isMarketingOptIn(),
                a.getRole(),
                a.getCreditLimitCents(),
                a.getBalanceCents(),
                a.isEmailVerified());
    }
}
