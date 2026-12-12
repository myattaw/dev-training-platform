package com.pracstack.bank.web;

import java.util.Map;
import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/**
 * A transfer that could not get its row locks in time (lock timeout or
 * deadlock) was rolled back completely. Tell the client it can safely retry,
 * instead of answering 500.
 */
@RestControllerAdvice
public class ApiExceptionHandler {
    @ExceptionHandler(PessimisticLockingFailureException.class)
    public ResponseEntity<Map<String, String>> busy(PessimisticLockingFailureException e) {
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .header("Retry-After", "1")
                .body(Map.of("message", "The accounts are busy. Nothing was changed; retry the transfer."));
    }
}
