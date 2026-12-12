package com.pracstack.support.service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** The body of {@code POST /api/workshops/{id}/bookings}. */
public record BookingForm(String attendee) {
    /** Field errors; empty when the form is valid. */
    public Map<String, List<String>> validate() {
        Map<String, List<String>> errors = new LinkedHashMap<>();
        if (attendee == null || attendee.isBlank() || attendee.strip().length() > 100) {
            errors.put("attendee", List.of("Attendee is required (at most 100 characters)."));
        }
        return errors;
    }
}
