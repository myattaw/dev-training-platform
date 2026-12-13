package com.pracstack.accounts.web;

/**
 * Body of PATCH /api/account: the fields a customer may change on their own account.
 * Jackson fills the record components from the JSON properties with the same names.
 */
public record ProfileUpdate(
        // BEGIN EDITABLE: profile-update-fields
        // An allowlist: only these JSON properties are read. Every other property (role,
        // creditLimitCents, ...) is skipped: FAIL_ON_UNKNOWN_PROPERTIES is off in Jackson 3.
        // Wrapper types: a property missing from the PATCH body is null. (Jackson 3 rejects a body
        // that leaves out a primitive boolean: FAIL_ON_NULL_FOR_PRIMITIVES is on.)
        String displayName,
        String email,
        String phone,
        Boolean marketingOptIn
        // END EDITABLE: profile-update-fields
        ) {}
