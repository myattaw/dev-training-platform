package com.pracstack.checkout.web;

import com.pracstack.checkout.data.CheckoutAttemptRepository;
import com.pracstack.checkout.data.LoyaltyAccountRepository;
import com.pracstack.checkout.data.ProductRepository;
import com.pracstack.checkout.data.PurchaseOrderRepository;
import com.pracstack.checkout.model.CheckoutAttempt;
import com.pracstack.checkout.model.Product;
import com.pracstack.checkout.service.OrderView;
import java.util.List;
import java.util.Map;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Read endpoints (provided, read-only): they show what was committed to the database. */
@RestController
public class ShopController {
    private final ProductRepository products;
    private final PurchaseOrderRepository orders;
    private final CheckoutAttemptRepository attempts;
    private final LoyaltyAccountRepository loyalty;

    public ShopController(ProductRepository products, PurchaseOrderRepository orders,
            CheckoutAttemptRepository attempts, LoyaltyAccountRepository loyalty) {
        this.products = products;
        this.orders = orders;
        this.attempts = attempts;
        this.loyalty = loyalty;
    }

    record ProductView(long id, String name, java.math.BigDecimal price, int stock) {
        static ProductView of(Product p) {
            return new ProductView(p.getId(), p.getName(), p.getPrice(), p.getStock());
        }
    }

    record AttemptView(long id, String customerId, String outcome, String reason) {
        static AttemptView of(CheckoutAttempt a) {
            return new AttemptView(a.getId(), a.getCustomerId(), a.getOutcome(), a.getReason());
        }
    }

    @GetMapping("/api/products")
    public List<ProductView> products() {
        return products.findAll(Sort.by("id")).stream().map(ProductView::of).toList();
    }

    @GetMapping("/api/products/{id}")
    public ResponseEntity<ProductView> product(@PathVariable long id) {
        return ResponseEntity.of(products.findById(id).map(ProductView::of));
    }

    @GetMapping("/api/orders")
    public List<OrderView> orders(@RequestParam String customerId) {
        return orders.findByCustomerIdOrderByIdAsc(customerId).stream().map(OrderView::of).toList();
    }

    @GetMapping("/api/orders/{id}")
    public ResponseEntity<OrderView> order(@PathVariable long id) {
        return ResponseEntity.of(orders.findById(id).map(OrderView::of));
    }

    @GetMapping("/api/checkout-attempts")
    public List<AttemptView> attempts(@RequestParam String customerId) {
        return attempts.findByCustomerIdOrderByIdAsc(customerId).stream().map(AttemptView::of).toList();
    }

    @GetMapping("/api/loyalty/{customerId}")
    public ResponseEntity<Map<String, Object>> loyalty(@PathVariable String customerId) {
        return ResponseEntity.of(loyalty.findByCustomerId(customerId)
                .map(a -> Map.<String, Object>of("customerId", a.getCustomerId(), "points", a.getPoints())));
    }
}
