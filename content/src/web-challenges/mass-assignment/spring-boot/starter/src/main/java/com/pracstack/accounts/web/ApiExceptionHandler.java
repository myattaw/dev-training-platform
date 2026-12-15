package com.pracstack.accounts.web;

import com.pracstack.accounts.model.InvalidFieldException;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** Turns exceptions into JSON error responses (provided). */
@RestControllerAdvice
public class ApiExceptionHandler {
    @ExceptionHandler(InvalidFieldException.class)
    public ResponseEntity<Map<String, Object>> invalid(InvalidFieldException e) {
        return ResponseEntity.badRequest().body(Map.of("errors", Map.of(e.getField(), e.getMessage())));
    }

    /** Malformed JSON, or a value of the wrong type (e.g. "marketingOptIn": "yes"). */
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, Object>> unreadable(HttpMessageNotReadableException e) {
        return ResponseEntity.badRequest().body(Map.of("detail", "The request body is not valid JSON for this endpoint."));
    }

    @ExceptionHandler(AdminOnlyException.class)
    public ResponseEntity<Map<String, Object>> forbidden(AdminOnlyException e) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("detail", e.getMessage()));
    }

    @ExceptionHandler(AccountNotFoundException.class)
    public ResponseEntity<Map<String, Object>> notFound(AccountNotFoundException e) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("detail", e.getMessage()));
    }
}
