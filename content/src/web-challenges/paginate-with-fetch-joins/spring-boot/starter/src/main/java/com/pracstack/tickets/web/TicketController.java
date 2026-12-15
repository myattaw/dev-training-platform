package com.pracstack.tickets.web;

import com.pracstack.tickets.service.TicketService;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/tickets")
public class TicketController {
    private final TicketService service;

    public TicketController(TicketService service) {
        this.service = service;
    }

    /** GET /api/tickets?page=0&size=20: one page of tickets, newest first. */
    @GetMapping
    public ResponseEntity<?> list(
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        if (page < 0 || size < 1 || size > 50) {
            return ResponseEntity.badRequest()
                    .body(Map.of("error", "page must be 0 or more, and size between 1 and 50."));
        }
        return ResponseEntity.ok(service.list(page, size));
    }
}
