package com.pracstack.accounts.web;

/**
 * Body of PATCH /api/account: the fields a customer may change on their own account.
 * Jackson fills the record components from the JSON properties with the same names.
 */
public record ProfileUpdate(
        // BEGIN EDITABLE: profile-update-fields
        // TODO (task "Define the profile request"): one component per field a customer may change.
        // END EDITABLE: profile-update-fields
        ) {}
