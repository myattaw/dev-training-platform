package com.pracstack.support.service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * The body of {@code PUT /api/customers/{id}}: the full set of editable fields
 * (a PUT replaces them all). {@code phone} is optional.
 */
public record CustomerForm(String name, String email, String phone, String tier) {
    public static final Set<String> TIERS = Set.of("standard", "gold", "platinum");

    /** Field errors ({@code "name" -> ["..."]}); empty when the form is valid. */
    public Map<String, List<String>> validate() {
        Map<String, List<String>> errors = new LinkedHashMap<>();
        if (name == null || name.isBlank() || name.strip().length() > 100) {
            errors.put("name", List.of("Name is required (at most 100 characters)."));
        }
        if (email == null || !email.strip().matches("[^@\\s]+@[^@\\s]+")) {
            errors.put("email", List.of("A valid email address is required."));
        }
        if (phone != null && phone.strip().length() > 40) {
            errors.put("phone", List.of("Phone must be at most 40 characters."));
        }
        if (tier == null || !TIERS.contains(tier.strip())) {
            errors.put("tier", List.of("Tier must be standard, gold or platinum."));
        }
        return errors;
    }
}
