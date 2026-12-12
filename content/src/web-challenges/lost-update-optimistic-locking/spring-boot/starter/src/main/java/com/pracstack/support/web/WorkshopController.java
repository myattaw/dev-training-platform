package com.pracstack.support.web;

import com.pracstack.support.service.BookingForm;
import com.pracstack.support.service.BookingResult;
import com.pracstack.support.service.BookingService;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Workshops and seat bookings. This controller already follows the contract:
 * it sends the ETag and passes the If-Match header (or null) to the service.
 */
@RestController
@RequestMapping("/api/workshops")
public class WorkshopController {
    private final BookingService bookings;

    public WorkshopController(BookingService bookings) {
        this.bookings = bookings;
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> get(@PathVariable long id) {
        return bookings.find(id)
                .<ResponseEntity<?>>map(w -> ResponseEntity.ok().eTag(ETags.of(w.version())).body(w))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping("/{id}/bookings")
    public ResponseEntity<?> book(
            @PathVariable long id,
            @RequestHeader(name = "If-Match", required = false) String ifMatch,
            @RequestBody BookingForm form) {
        return switch (bookings.book(id, ifMatch, form)) {
            case BookingResult.Booked booked ->
                    ResponseEntity.ok().eTag(ETags.of(booked.workshop().version())).body(booked.workshop());
            case BookingResult.NotFound notFound -> ResponseEntity.notFound().build();
            case BookingResult.PreconditionRequired required -> ResponseEntity.status(HttpStatus.PRECONDITION_REQUIRED)
                    .body(Map.of("message", "Send If-Match with the ETag of the workshop you read."));
            case BookingResult.PreconditionFailed failed -> ResponseEntity.status(HttpStatus.PRECONDITION_FAILED)
                    .eTag(ETags.of(failed.currentVersion()))
                    .body(Map.of("message", "The workshop changed since you read it. Read it again."));
            case BookingResult.Invalid invalid -> ResponseEntity.badRequest().body(Map.of("errors", invalid.errors()));
            case BookingResult.SoldOut soldOut -> ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("message", "No seats left."));
        };
    }
}
