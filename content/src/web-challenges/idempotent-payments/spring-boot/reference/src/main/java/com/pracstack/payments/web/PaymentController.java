package com.pracstack.payments.web;

// BEGIN EDITABLE: imports
import com.pracstack.payments.data.PaymentRepository;
import com.pracstack.payments.service.PaymentResponse;
import com.pracstack.payments.service.PaymentService;
import java.util.List;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
// END EDITABLE: imports

@RestController
@RequestMapping("/api/payments")
public class PaymentController {
    /** Keys longer than this are rejected (the column holds 255 characters). */
    public static final int MAX_KEY_LENGTH = 255;

    private final PaymentService service;
    private final PaymentRepository payments;

    public PaymentController(PaymentService service, PaymentRepository payments) {
        this.service = service;
        this.payments = payments;
    }

    @PostMapping
    public ResponseEntity<Object> pay(
            @RequestHeader(name = "Idempotency-Key", required = false) String idempotencyKey,
            @RequestBody PaymentRequest request) {
        // BEGIN EDITABLE: require-key
        if (idempotencyKey == null || idempotencyKey.isBlank() || idempotencyKey.length() > MAX_KEY_LENGTH) {
            return ResponseEntity.badRequest()
                    .body(Map.of("error", "An Idempotency-Key header (1-255 characters) is required."));
        }
        // END EDITABLE: require-key
        PaymentResponse response = service.pay(idempotencyKey, request);
        return ResponseEntity.status(response.status()).body(response.body());
    }

    @GetMapping("/{id}")
    public ResponseEntity<PaymentView> getById(@PathVariable long id) {
        return ResponseEntity.of(payments.findById(id).map(PaymentView::of));
    }

    @GetMapping
    public List<PaymentView> byOrder(@RequestParam String orderId) {
        return payments.findByOrderIdOrderByIdAsc(orderId).stream().map(PaymentView::of).toList();
    }
}
