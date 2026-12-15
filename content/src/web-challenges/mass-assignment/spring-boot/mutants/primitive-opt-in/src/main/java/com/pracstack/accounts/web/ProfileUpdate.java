package com.pracstack.accounts.web;

/**
 * Body of PATCH /api/account: the fields a customer may change on their own account.
 * Jackson fills the record components from the JSON properties with the same names.
 */
public record ProfileUpdate(
        // BEGIN EDITABLE: profile-update-fields
        String displayName,
        String email,
        String phone,
        boolean marketingOptIn
        // END EDITABLE: profile-update-fields
        ) {}
