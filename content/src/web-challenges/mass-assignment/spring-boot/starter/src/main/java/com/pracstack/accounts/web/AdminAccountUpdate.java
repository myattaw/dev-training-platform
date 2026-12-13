package com.pracstack.accounts.web;

/**
 * Body of PATCH /api/admin/accounts/{id} (provided): the only fields an administrator
 * changes there. A field that is absent from the JSON is null: leave it unchanged.
 */
public record AdminAccountUpdate(String role, Long creditLimitCents) {}
