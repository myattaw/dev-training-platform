package com.pracstack.checkout.diagnostics;

import com.pracstack.checkout.service.CheckoutRequest;
import com.pracstack.checkout.service.CheckoutService;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.springframework.core.NestedExceptionUtils;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Diagnostics (provided).
 *
 * <ul>
 *   <li>GET /api/_diagnostics/gateway-calls: the payment gateway calls of the last
 *       request, and whether the database was left alone during them;</li>
 *   <li>POST /api/_diagnostics/load-test?checkouts=4: runs that many checkouts of the
 *       Load Test Widget (product 9, quantity 1, an approved card) at the same time,
 *       through CheckoutService, like simultaneous customers, and reports how many
 *       succeeded.</li>
 * </ul>
 */
@RestController
public class DiagnosticsController {
    public static final long LOAD_TEST_PRODUCT_ID = 9;

    private final GatewayCallLog calls;
    private final CheckoutService checkout;

    public DiagnosticsController(GatewayCallLog calls, CheckoutService checkout) {
        this.calls = calls;
        this.checkout = checkout;
    }

    @GetMapping("/api/_diagnostics/gateway-calls")
    public ResponseEntity<Map<String, Object>> gatewayCalls() {
        DiagnosticsFilter.LastRequest last = DiagnosticsFilter.last();
        if (last == null) {
            return ResponseEntity.status(404).body(Map.of("message", "No request has been measured yet."));
        }
        long inside = last.calls().stream().filter(GatewayCallLog.Call::insideTransaction).count();
        long holding = last.calls().stream().filter(c -> c.connectionsInUse() > 0).count();
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("method", last.method());
        body.put("path", last.path());
        body.put("gatewayCalls", last.calls().size());
        body.put("callsInsideTransaction", inside);
        body.put("callsHoldingConnection", holding);
        body.put("safe", inside == 0 && holding == 0);
        return ResponseEntity.ok(body);
    }

    @PostMapping("/api/_diagnostics/load-test")
    public Map<String, Object> loadTest(@RequestParam(defaultValue = "4") int checkouts) throws InterruptedException {
        int n = Math.max(1, Math.min(8, checkouts));
        int before = calls.all().size();
        ExecutorService threads = Executors.newFixedThreadPool(n);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<String>> results = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            results.add(threads.submit(() -> {
                start.await();
                try {
                    checkout.checkout(new CheckoutRequest(LOAD_TEST_PRODUCT_ID, 1, "tok_visa"));
                    return null;
                } catch (RuntimeException e) {
                    Throwable cause = NestedExceptionUtils.getMostSpecificCause(e);
                    return e.getClass().getSimpleName() + ": " + cause.getMessage();
                }
            }));
        }
        start.countDown();
        int failed = 0;
        Set<String> errors = new LinkedHashSet<>();
        for (Future<String> result : results) {
            String error;
            try {
                error = result.get();
            } catch (Exception e) {
                error = e.toString();
            }
            if (error != null) {
                failed++;
                errors.add(error);
            }
        }
        threads.shutdown();
        List<GatewayCallLog.Call> made = calls.all().subList(before, calls.all().size());
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("checkouts", n);
        body.put("succeeded", n - failed);
        body.put("failed", failed);
        body.put("errors", List.copyOf(errors));
        body.put("gatewayCalls", made.size());
        body.put("callsInsideTransaction", made.stream().filter(GatewayCallLog.Call::insideTransaction).count());
        body.put("allSucceeded", failed == 0);
        return body;
    }
}
