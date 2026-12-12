package com.pracstack.payments.web;

import java.util.Map;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/**
 * A second request inserting the same Idempotency-Key while the first is still
 * running violates the unique constraint: the transaction is rolled back (no
 * charge, nothing stored) and the client gets 409 Conflict, as the IETF
 * Idempotency-Key draft recommends for a request that is still being processed.
 */
@RestControllerAdvice
public class ApiExceptionHandler {
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Map<String, String>> concurrentRequest(DataIntegrityViolationException e) {
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(Map.of("error", "A request with this Idempotency-Key is already being processed."));
    }
}
