package com.pracstack.shop.web;

import com.pracstack.shop.data.CustomerOrderRepository;
import com.pracstack.shop.data.ProductRepository;
import com.pracstack.shop.model.CustomerOrder;
import com.pracstack.shop.model.Product;
import com.pracstack.shop.service.OrderService;
import com.pracstack.shop.service.OutOfStockException;
import com.pracstack.shop.service.PlaceOrderRequest;
import com.pracstack.shop.service.UnknownProductException;
import java.math.BigDecimal;
import java.net.URI;
import java.util.List;
import java.util.Map;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Orders and products (provided, read-only). */
@RestController
public class OrderController {
    private final OrderService service;
    private final CustomerOrderRepository orders;
    private final ProductRepository products;

    public OrderController(OrderService service, CustomerOrderRepository orders, ProductRepository products) {
        this.service = service;
        this.orders = orders;
        this.products = products;
    }

    public record OrderView(long id, String customerEmail, BigDecimal total, String status) {
        static OrderView of(CustomerOrder o) {
            return new OrderView(o.getId(), o.getCustomerEmail(), o.getTotal(), o.getStatus());
        }
    }

    public record ProductView(long id, String name, BigDecimal price, int stock) {
        static ProductView of(Product p) {
            return new ProductView(p.getId(), p.getName(), p.getPrice(), p.getStock());
        }
    }

    @PostMapping("/api/orders")
    public ResponseEntity<?> place(@RequestBody PlaceOrderRequest request) {
        if (!isValid(request)) {
            return ResponseEntity.badRequest().body(Map.of("error", "invalid-request"));
        }
        CustomerOrder order = service.placeOrder(request);
        return ResponseEntity.created(URI.create("/api/orders/" + order.getId())).body(OrderView.of(order));
    }

    @GetMapping("/api/orders")
    public List<OrderView> byEmail(@RequestParam String email) {
        return orders.findByCustomerEmailOrderByIdAsc(email).stream().map(OrderView::of).toList();
    }

    @GetMapping("/api/orders/{id}")
    public ResponseEntity<OrderView> one(@PathVariable long id) {
        return ResponseEntity.of(orders.findById(id).map(OrderView::of));
    }

    @GetMapping("/api/products")
    public List<ProductView> products() {
        return products.findAll(Sort.by("id")).stream().map(ProductView::of).toList();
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

    private static boolean isValid(PlaceOrderRequest request) {
        if (request.customerEmail() == null || !request.customerEmail().contains("@")) return false;
        if (request.lines() == null || request.lines().isEmpty()) return false;
        return request.lines().stream().allMatch(line -> line != null && line.productId() != null
                && line.quantity() != null && line.quantity() >= 1 && line.quantity() <= 100);
    }
}
