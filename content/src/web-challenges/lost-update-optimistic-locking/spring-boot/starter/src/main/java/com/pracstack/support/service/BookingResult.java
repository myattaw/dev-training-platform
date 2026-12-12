package com.pracstack.support.service;

import java.util.List;
import java.util.Map;

/** What {@link BookingService#book} can answer. */
public sealed interface BookingResult {
    /** The seat was booked; {@code workshop} shows the stored state, with its new version. */
    record Booked(WorkshopView workshop) implements BookingResult {
    }

    /** There is no workshop with that id (404). */
    record NotFound() implements BookingResult {
    }

    /** The request has no If-Match header (428). */
    record PreconditionRequired() implements BookingResult {
    }

    /** The If-Match header does not match the current version (412). */
    record PreconditionFailed(long currentVersion) implements BookingResult {
    }

    /** The body is invalid (400). */
    record Invalid(Map<String, List<String>> errors) implements BookingResult {
    }

    /** The workshop has no seat left (409). */
    record SoldOut() implements BookingResult {
    }
}
