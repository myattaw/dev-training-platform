package com.pracstack.inventory.web;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;

/**
 * Builds error responses in the documented format, provided by PracStack (you
 * do not write it): {@code { "error": { "code": "...", "message": "..." } }},
 * plus {@code "fields"} when you pass them (validation_failed only). You decide
 * the status, the code and the message; this only builds the body.
 */
public final class ApiErrors {
    private ApiErrors() {}

    /** An error without fields: {@code { "error": { "code", "message" } }}. */
    public static ResponseEntity<Map<String, Object>> response(HttpStatusCode status, String code, String message) {
        return response(status, code, message, null);
    }

    /** An error with fields (field name to messages); pass {@code Map.of()} for an empty object. */
    public static ResponseEntity<Map<String, Object>> response(
            HttpStatusCode status, String code, String message, Map<String, List<String>> fields) {
        Map<String, Object> error = new LinkedHashMap<>();
        error.put("code", code);
        error.put("message", message);
        if (fields != null) error.put("fields", fields);
        return ResponseEntity.status(status).body(Map.of("error", error));
    }
}
