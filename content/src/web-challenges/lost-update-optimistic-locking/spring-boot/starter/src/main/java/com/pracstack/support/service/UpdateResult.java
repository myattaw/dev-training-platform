package com.pracstack.support.service;

import java.util.List;
import java.util.Map;

/** What {@link CustomerService#update} can answer. */
public sealed interface UpdateResult {
    /** The customer was changed; {@code customer} shows the stored state, with its new version. */
    record Updated(CustomerView customer) implements UpdateResult {
    }

    /** There is no customer with that id. */
    record NotFound() implements UpdateResult {
    }

    /** The request has no If-Match header: the client did not say which version it edited (428). */
    record PreconditionRequired() implements UpdateResult {
    }

    /** The If-Match header does not match the current version: the client edited a stale copy (412). */
    record PreconditionFailed(long currentVersion) implements UpdateResult {
    }

    /** The body is invalid (400). */
    record Invalid(Map<String, List<String>> errors) implements UpdateResult {
    }
}
