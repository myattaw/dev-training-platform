package com.pracstack.inventory.web;

// BEGIN EDITABLE: imports
import com.pracstack.inventory.errors.ConflictException;
import com.pracstack.inventory.errors.InvalidInputException;
import com.pracstack.inventory.errors.NotFoundException;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
// END EDITABLE: imports

/**
 * Central error handling for every controller.
 *
 * <p>Every error response must use the documented format; {@link ApiErrors} builds
 * the body. Map NotFoundException, ConflictException and InvalidInputException,
 * answer a request body that cannot be read with validation_failed, keep the
 * framework's own client errors (an unknown route is 404, not 500), and answer
 * anything else with 500 "internal" and a generic message, logging the details on
 * the server only.
 */
@RestControllerAdvice
public class ApiExceptionHandler {
    // BEGIN EDITABLE: handlers
    private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);

    @ExceptionHandler(InvalidInputException.class)
    public ResponseEntity<Map<String, Object>> invalidInput(InvalidInputException ex) {
        return ApiErrors.response(HttpStatus.BAD_REQUEST, "validation_failed", ex.getMessage(), ex.fields());
    }

    /** Malformed JSON or a value of the wrong type: the serializer's message names internal classes. */
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, Object>> unreadableBody(HttpMessageNotReadableException ex) {
        return ApiErrors.response(HttpStatus.BAD_REQUEST, "validation_failed", "The request body could not be read.", Map.of());
    }

    @ExceptionHandler(NotFoundException.class)
    public ResponseEntity<Map<String, Object>> notFound(NotFoundException ex) {
        return ApiErrors.response(HttpStatus.NOT_FOUND, "not_found", ex.getMessage());
    }

    @ExceptionHandler(ConflictException.class)
    public ResponseEntity<Map<String, Object>> conflict(ConflictException ex) {
        return ApiErrors.response(HttpStatus.CONFLICT, "conflict", ex.getMessage());
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, Object>> unexpected(Exception ex) {
        // Spring MVC's own client errors (unknown route, unsupported method, ...)
        // also arrive here: keep their status instead of turning them into a 500.
        if (ex instanceof ErrorResponse framework && framework.getStatusCode().is4xxClientError()) {
            return framework.getStatusCode().value() == 404
                    ? ApiErrors.response(framework.getStatusCode(), "not_found", "No endpoint matches this request.")
                    : ApiErrors.response(framework.getStatusCode(), "validation_failed", "The request is not supported.", Map.of());
        }
        log.error("Unhandled exception", ex); // the details stay in the server log
        return ApiErrors.response(HttpStatus.INTERNAL_SERVER_ERROR, "internal", String.valueOf(ex.getMessage()));
    }
    // END EDITABLE: handlers
}
