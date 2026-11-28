package com.pracstack.orders.service;

import com.pracstack.orders.model.CreateOrderRequest;
import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Test-only endpoints added by PracStack for task tests (not part of the
 * assignment): they call one piece of OrderService directly, so each task can
 * be checked before the POST endpoint that uses it is written.
 */
@RestController
@RequestMapping("/__probe")
class TaskProbes {
    private final OrderService service;

    TaskProbes(OrderService service) {
        this.service = service;
    }

    /** validate(…) with the customer id trimmed ("" when missing) and the lines as given. */
    @PostMapping("/validate")
    Map<String, Object> validate(@RequestBody CreateOrderRequest request) {
        String customerId = request.customerId() == null ? "" : request.customerId().trim();
        Map<String, Object> errors = service.validate(customerId, request.lines() == null ? List.of() : request.lines());
        return Map.of("errors", errors == null ? Map.of() : errors);
    }

    /** discountFor(subtotal). */
    @PostMapping("/discount")
    Map<String, Object> discount(@RequestBody Map<String, String> body) {
        return Map.of("discount", OrderService.discountFor(new BigDecimal(body.get("subtotal"))));
    }

    /** place(request), reported as { result, order | errors | productId }. */
    @PostMapping("/place")
    Map<String, Object> place(@RequestBody CreateOrderRequest request) {
        Map<String, Object> out = new LinkedHashMap<>();
        OrderResult result = service.place(request);
        if (result instanceof OrderResult.Created created) {
            out.put("result", "created");
            out.put("order", created.order());
        } else if (result instanceof OrderResult.Invalid invalid) {
            out.put("result", "invalid");
            out.put("errors", invalid.errors());
        } else if (result instanceof OrderResult.InsufficientStock stock) {
            out.put("result", "insufficient-stock");
            out.put("productId", stock.productId());
        } else {
            out.put("result", "none");
        }
        return out;
    }
}
