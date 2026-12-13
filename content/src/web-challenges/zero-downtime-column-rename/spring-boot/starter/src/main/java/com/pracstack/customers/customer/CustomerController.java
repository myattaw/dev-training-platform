package com.pracstack.customers.customer;

import java.net.URI;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/**
 * Release 2's customer API (provided, read-only). The data access is yours: CustomerStore.
 *
 * GET  /api/customers/{id}                 200 { "id", "name", "phoneNumber" } or 404
 * POST /api/customers                      { "name", "phoneNumber" } → 201 with Location, or 400
 * PUT  /api/customers/{id}/phone-number    { "phoneNumber" } → 200 with the customer, 404 or 400
 */
@RestController
public class CustomerController {

    public record CreateCustomerRequest(String name, String phoneNumber) {
    }

    public record PhoneNumberRequest(String phoneNumber) {
    }

    private final CustomerStore store;

    public CustomerController(CustomerStore store) {
        this.store = store;
    }

    @GetMapping("/api/customers/{id}")
    public ResponseEntity<?> get(@PathVariable long id) {
        return store.find(id).<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.status(404).body(Map.of("error", "not-found")));
    }

    @PostMapping("/api/customers")
    public ResponseEntity<?> create(@RequestBody CreateCustomerRequest request) {
        if (invalid(request.name(), 100) || invalid(request.phoneNumber(), 30)) {
            return ResponseEntity.badRequest().body(Map.of("error", "invalid-request"));
        }
        Customer customer = store.insert(request.name().trim(), request.phoneNumber().trim());
        return ResponseEntity.created(URI.create("/api/customers/" + customer.id())).body(customer);
    }

    @PutMapping("/api/customers/{id}/phone-number")
    public ResponseEntity<?> updatePhoneNumber(@PathVariable long id, @RequestBody PhoneNumberRequest request) {
        if (invalid(request.phoneNumber(), 30)) {
            return ResponseEntity.badRequest().body(Map.of("error", "invalid-request"));
        }
        if (!store.updatePhoneNumber(id, request.phoneNumber().trim())) {
            return ResponseEntity.status(404).body(Map.of("error", "not-found"));
        }
        return get(id);
    }

    private static boolean invalid(String value, int maxLength) {
        return value == null || value.isBlank() || value.trim().length() > maxLength;
    }
}
