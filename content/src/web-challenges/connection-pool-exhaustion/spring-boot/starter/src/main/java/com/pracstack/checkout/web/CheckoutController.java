package com.pracstack.checkout.web;

import com.pracstack.checkout.data.OrderRepository;
import com.pracstack.checkout.data.ProductRepository;
import com.pracstack.checkout.service.CheckoutRequest;
import com.pracstack.checkout.service.CheckoutResult;
import com.pracstack.checkout.service.CheckoutService;
import com.pracstack.checkout.service.OrderView;
import com.pracstack.checkout.service.OutOfStockException;
import com.pracstack.checkout.service.UnknownProductException;
import java.net.URI;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** The checkout, order and product endpoints (provided). */
@RestController
public class CheckoutController {
    /** The JSON body of POST /api/checkouts, before validation. */
    public record CheckoutBody(Long productId, Integer quantity, String cardToken) {}

    private final CheckoutService checkout;
    private final OrderRepository orders;
    private final ProductRepository products;

    public CheckoutController(CheckoutService checkout, OrderRepository orders, ProductRepository products) {
        this.checkout = checkout;
        this.orders = orders;
        this.products = products;
    }

    @PostMapping("/api/checkouts")
    public ResponseEntity<?> checkout(@RequestBody CheckoutBody body) {
        Map<String, List<String>> errors = new LinkedHashMap<>();
        if (body.productId() == null) errors.put("productId", List.of("Product is required."));
        if (body.quantity() == null || body.quantity() < 1 || body.quantity() > 10) {
            errors.put("quantity", List.of("Quantity must be a whole number from 1 to 10."));
        }
        if (body.cardToken() == null || body.cardToken().isBlank()) {
            errors.put("cardToken", List.of("Card token is required."));
        }
        if (!errors.isEmpty()) return ResponseEntity.badRequest().body(Map.of("errors", errors));

        CheckoutResult result = checkout.checkout(
                new CheckoutRequest(body.productId(), body.quantity(), body.cardToken().strip()));
        return switch (result) {
            case CheckoutResult.Paid paid ->
                    ResponseEntity.created(URI.create("/api/orders/" + paid.order().id())).body(paid.order());
            case CheckoutResult.Declined declined -> ResponseEntity.status(HttpStatus.PAYMENT_REQUIRED).body(declined.order());
        };
    }

    @GetMapping("/api/orders/{id}")
    public ResponseEntity<OrderView> order(@PathVariable long id) {
        return ResponseEntity.of(orders.findById(id).map(OrderView::of));
    }

    @GetMapping("/api/products/{id}")
    public ResponseEntity<Map<String, Object>> product(@PathVariable long id) {
        return ResponseEntity.of(products.findById(id).map(p -> Map.<String, Object>of(
                "id", p.getId(), "name", p.getName(), "unitPrice", p.getUnitPrice(), "stock", p.getStock())));
    }

    @ExceptionHandler(UnknownProductException.class)
    public ResponseEntity<Map<String, Object>> unknownProduct(UnknownProductException e) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("message", e.getMessage(), "productId", e.productId()));
    }

    @ExceptionHandler(OutOfStockException.class)
    public ResponseEntity<Map<String, Object>> outOfStock(OutOfStockException e) {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("message", e.getMessage(), "productId", e.productId()));
    }
}
