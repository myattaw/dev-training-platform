package com.pracstack.availability.web;

import com.pracstack.availability.inventory.InventoryException;
import com.pracstack.availability.inventory.StockLevel;
import com.pracstack.availability.resilience.CircuitOpenException;
import com.pracstack.availability.service.AvailabilityService;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

/** GET /api/products/{sku}/availability and its error answers (provided). */
@RestController
public class AvailabilityController {
    private final AvailabilityService availability;

    public AvailabilityController(AvailabilityService availability) {
        this.availability = availability;
    }

    @GetMapping("/api/products/{sku}/availability")
    public Map<String, Object> availability(@PathVariable String sku) {
        StockLevel stock = availability.availability(sku);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("sku", stock.sku());
        body.put("available", stock.available());
        body.put("inStock", stock.available() > 0);
        return body;
    }

    @ExceptionHandler(CircuitOpenException.class)
    public ResponseEntity<Map<String, Object>> circuitOpen(CircuitOpenException e) {
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .header(HttpHeaders.RETRY_AFTER, String.valueOf(e.retryAfterSeconds()))
                .body(Map.of("message", "Availability is temporarily unavailable. Try again later.",
                        "reason", "circuit-open", "retryAfterSeconds", e.retryAfterSeconds()));
    }

    @ExceptionHandler(InventoryException.class)
    public ResponseEntity<Map<String, Object>> inventoryFailed(InventoryException e) {
        if (e.status() == 404) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", "Unknown product.", "sku", e.sku()));
        }
        if (e.status() == 400) {
            return ResponseEntity.badRequest().body(Map.of("message", "Invalid SKU.", "sku", e.sku()));
        }
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of(
                "message", "Availability is temporarily unavailable.", "reason", "inventory-unavailable"));
    }
}
