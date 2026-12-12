package com.pracstack.payments.diagnostics;

import com.pracstack.payments.processor.FakePaymentProcessor;
import com.pracstack.payments.processor.FakePaymentProcessor.Charge;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Read-only diagnostics of the processor sandbox (provided):
 * GET /api/_diagnostics/charges?orderId=ORD-1001 returns
 * { "orderId", "count", "everyChargeReserved", "charges": [...] }.
 * count is how many times the card was charged for that order;
 * everyChargeReserved is true when the Idempotency-Key of every one of those
 * charges was already stored in the database when the card was charged.
 */
@RestController
@RequestMapping("/api/_diagnostics")
public class ChargeDiagnosticsController {
    private final FakePaymentProcessor processor;

    public ChargeDiagnosticsController(FakePaymentProcessor processor) {
        this.processor = processor;
    }

    @GetMapping("/charges")
    public Map<String, Object> charges(@RequestParam(required = false) String orderId) {
        List<Charge> charges = processor.charges().stream()
                .filter(c -> orderId == null || orderId.equals(c.orderId()))
                .toList();
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("orderId", orderId);
        body.put("count", charges.size());
        body.put("everyChargeReserved", charges.stream().allMatch(Charge::keyReserved));
        body.put("charges", charges);
        return body;
    }
}
