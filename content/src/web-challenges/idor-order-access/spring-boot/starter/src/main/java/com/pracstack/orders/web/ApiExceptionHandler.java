package com.pracstack.orders.web;

import com.pracstack.orders.service.ChangeNotAllowedException;
import com.pracstack.orders.service.ItemNotFoundException;
import com.pracstack.orders.service.OrderNotFoundException;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** Turns the service exceptions into JSON error responses (provided). */
@RestControllerAdvice
public class ApiExceptionHandler {
    @ExceptionHandler({OrderNotFoundException.class, ItemNotFoundException.class})
    public ResponseEntity<Map<String, String>> notFound(RuntimeException e) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("detail", e.getMessage()));
    }

    @ExceptionHandler(ChangeNotAllowedException.class)
    public ResponseEntity<Map<String, String>> forbidden(ChangeNotAllowedException e) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("detail", e.getMessage()));
    }
}
