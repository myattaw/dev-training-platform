package com.pracstack.checkout.web;

import com.pracstack.checkout.payment.PaymentDeclinedException;
import com.pracstack.checkout.service.CheckoutRequest;
import com.pracstack.checkout.service.CheckoutService;
import com.pracstack.checkout.service.OrderView;
import com.pracstack.checkout.service.OutOfStockException;
import com.pracstack.checkout.service.UnknownProductException;
import java.net.URI;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** POST /api/checkout (provided, read-only). */
@RestController
public class CheckoutController {
    private final CheckoutService checkout;

    public CheckoutController(CheckoutService checkout) {
        this.checkout = checkout;
    }

    @PostMapping("/api/checkout")
    public ResponseEntity<?> checkout(@RequestBody CheckoutRequest request) throws Exception {
        if (!isValid(request)) {
            return ResponseEntity.badRequest().body(Map.of("error", "invalid-request"));
        }
        try {
            OrderView order = checkout.checkout(request);
            return ResponseEntity.created(URI.create("/api/orders/" + order.id())).body(order);
        } catch (PaymentDeclinedException declined) {
            return ResponseEntity.status(HttpStatus.PAYMENT_REQUIRED)
                    .body(Map.of("error", "payment-declined", "reason", declined.reason()));
        }
    }

    @ExceptionHandler(OutOfStockException.class)
    public ResponseEntity<?> outOfStock(OutOfStockException e) {
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(Map.of("error", "out-of-stock", "productId", e.productId()));
    }

    @ExceptionHandler(UnknownProductException.class)
    public ResponseEntity<?> unknownProduct(UnknownProductException e) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("error", "unknown-product", "productId", e.productId()));
    }

    private static boolean isValid(CheckoutRequest request) {
        if (request.customerId() == null || request.customerId().isBlank()) return false;
        if (request.paymentToken() == null || request.paymentToken().isBlank()) return false;
        if (request.lines() == null || request.lines().isEmpty()) return false;
        return request.lines().stream().allMatch(line -> line != null && line.productId() != null
                && line.quantity() != null && line.quantity() >= 1 && line.quantity() <= 100);
    }
}
