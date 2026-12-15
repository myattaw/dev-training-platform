package com.pracstack.support.web;

import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/**
 * The safety net for the race between two requests that both passed the
 * If-Match check: when the second one commits, Hibernate's versioned UPDATE
 * ({@code ... where id=? and version=?}) changes no row and Spring throws
 * ObjectOptimisticLockingFailureException. That client also edited a stale
 * copy, so it gets the same answer as a stale If-Match: 412.
 */
@RestControllerAdvice
public class ApiExceptionHandler {
    @ExceptionHandler(ObjectOptimisticLockingFailureException.class)
    public ResponseEntity<Map<String, String>> staleWrite(ObjectOptimisticLockingFailureException e) {
        return ResponseEntity.status(HttpStatus.PRECONDITION_FAILED)
                .body(Map.of("message", "The record changed while you were saving it. Read it again."));
    }
}
