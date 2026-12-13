package com.pracstack.checkout.shop;

// BEGIN EDITABLE: imports
import com.pracstack.checkout.payment.PaymentUnavailableException;
import com.pracstack.checkout.tracing.CorrelationId;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
// END EDITABLE: imports

/**
 * Error responses as RFC 9457 problem details (application/problem+json):
 * { "type", "title", "status", "detail", ... }. The customer's error page shows the
 * reference support needs to find the request in the logs.
 */
@RestControllerAdvice
public class CheckoutErrors {
    private static final Logger log = LoggerFactory.getLogger("checkout");

    @ExceptionHandler(InvalidCheckoutException.class)
    public ResponseEntity<ProblemDetail> invalid(InvalidCheckoutException e) {
        return respond(problem(HttpStatus.BAD_REQUEST, "Invalid checkout request", e.getMessage()));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ProblemDetail> unreadable(HttpMessageNotReadableException e) {
        log.warn("Checkout rejected: the body is not valid JSON");
        return respond(problem(HttpStatus.BAD_REQUEST, "Invalid checkout request", "The body is not valid JSON."));
    }

    @ExceptionHandler(PaymentDeclinedException.class)
    public ResponseEntity<ProblemDetail> declined(PaymentDeclinedException e) {
        ProblemDetail problem = problem(HttpStatus.PAYMENT_REQUIRED, "Payment declined", e.getMessage());
        problem.setProperty("reason", e.reason());
        return respond(problem);
    }

    @ExceptionHandler(PaymentUnavailableException.class)
    public ResponseEntity<ProblemDetail> unavailable(PaymentUnavailableException e) {
        log.error("Payment service unavailable: {}", e.getMessage());
        return respond(problem(HttpStatus.BAD_GATEWAY, "Payment service unavailable", "Please try again later."));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ProblemDetail> unexpected(Exception e) {
        log.error("Unexpected error: {}", e.toString());
        return respond(problem(HttpStatus.INTERNAL_SERVER_ERROR, "Unexpected error", "Please try again later."));
    }

    private ProblemDetail problem(HttpStatus status, String title, String detail) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setTitle(title);
        // BEGIN EDITABLE: problem-correlation-id
        problem.setProperty("correlationId", MDC.get(CorrelationId.MDC_KEY));
        // END EDITABLE: problem-correlation-id
        return problem;
    }

    private static ResponseEntity<ProblemDetail> respond(ProblemDetail problem) {
        return ResponseEntity.status(problem.getStatus()).body(problem);
    }
}
