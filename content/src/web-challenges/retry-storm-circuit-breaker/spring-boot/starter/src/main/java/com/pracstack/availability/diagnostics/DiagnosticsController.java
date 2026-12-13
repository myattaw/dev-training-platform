package com.pracstack.availability.diagnostics;

import com.pracstack.availability.inventory.FakeInventory;
import com.pracstack.availability.resilience.AdjustableClock;
import com.pracstack.availability.resilience.CircuitOpenException;
import com.pracstack.availability.resilience.InventoryCircuit;
import com.pracstack.availability.resilience.RetryPolicy;
import com.pracstack.availability.service.AvailabilityService;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Diagnostics (provided, read-only). See the challenge instructions:
 * reset, inventory scripting, the clock, the last request's calls and sleeps,
 * the circuit state, the backoff check and the half-open race.
 */
@RestController
public class DiagnosticsController {
    private static final Logger log = LoggerFactory.getLogger("diagnostics");
    private static final Set<String> FAILURES = Set.of("500", "502", "503", "504", "timeout");

    private final FakeInventory inventory;
    private final AdjustableClock clock;
    private final InventoryCircuit circuit;
    private final BackoffCheck backoffCheck;
    private final RequestRecorder recorder;
    private final AvailabilityService availability;

    public DiagnosticsController(FakeInventory inventory, AdjustableClock clock, InventoryCircuit circuit,
            RetryPolicy policy, RequestRecorder recorder, AvailabilityService availability) {
        this.inventory = inventory;
        this.clock = clock;
        this.circuit = circuit;
        this.backoffCheck = new BackoffCheck(policy);
        this.recorder = recorder;
        this.availability = availability;
    }

    @PostMapping("/api/_diagnostics/reset")
    public Map<String, Object> reset() {
        inventory.reset();
        circuit.reset();
        recorder.clear();
        log.info("Reset: inventory healthy, call log cleared, new closed circuit breaker");
        return Map.of("reset", true, "clockMs", clock.elapsedMillis());
    }

    @PostMapping("/api/_diagnostics/inventory")
    public ResponseEntity<Map<String, Object>> script(@RequestParam(required = false) Integer failNext,
            @RequestParam(required = false) Boolean down, @RequestParam(required = false) String failure) {
        if (failure != null && !FAILURES.contains(failure)) {
            return ResponseEntity.badRequest().body(Map.of("message", "failure must be one of " + FAILURES));
        }
        inventory.script(failNext, down, failure);
        Object[] s = inventory.settings();
        return ResponseEntity.ok(Map.of("failNext", s[0], "down", s[1], "failure", s[2]));
    }

    @PostMapping("/api/_diagnostics/clock/advance")
    public Map<String, Object> advance(@RequestParam long seconds) {
        clock.advance(Duration.ofSeconds(seconds));
        log.info("Clock moved forward {} s, now t={} ms", seconds, clock.elapsedMillis());
        return Map.of("clockMs", clock.elapsedMillis());
    }

    @GetMapping("/api/_diagnostics/inventory-calls")
    public ResponseEntity<Map<String, Object>> inventoryCalls() {
        RequestRecorder.Recording last = recorder.last();
        if (last == null) return ResponseEntity.status(404).body(Map.of("message", "No request has been recorded yet."));
        int calls = last.calls().size();
        List<Long> sleeps = last.sleepsMs();
        boolean backoffOk = sleeps.size() >= calls - 1;
        for (int i = 0; i < sleeps.size(); i++) backoffOk &= BackoffCheck.inRange(i + 1, sleeps.get(i));
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("method", last.method());
        body.put("path", last.path());
        body.put("inventoryCalls", calls);
        body.put("sleeps", sleeps.size());
        body.put("sleepsMs", sleeps);
        body.put("backoffOk", backoffOk);
        body.put("calls", last.calls());
        return ResponseEntity.ok(body);
    }

    @GetMapping("/api/_diagnostics/circuit")
    public Map<String, Object> circuit() {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("state", circuit.current().state().name());
        body.put("clockMs", clock.elapsedMillis());
        body.put("inventoryCallsSinceReset", inventory.totalCalls());
        return body;
    }

    @GetMapping("/api/_diagnostics/backoff-check")
    public Map<String, Object> backoffCheck() {
        return backoffCheck.run();
    }

    @PostMapping("/api/_diagnostics/half-open-race")
    public Map<String, Object> halfOpenRace(@RequestParam(defaultValue = "3") int requests) throws Exception {
        int n = Math.max(2, Math.min(8, requests));
        int before = inventory.totalCalls();
        inventory.setAnswerDelayMs(300);
        CyclicBarrier start = new CyclicBarrier(n);
        ExecutorService pool = Executors.newFixedThreadPool(n);
        List<Future<String>> results = new ArrayList<>();
        try {
            for (int i = 0; i < n; i++) {
                results.add(pool.submit(() -> {
                    start.await();
                    try {
                        availability.availability("SKU-150");
                        return "succeeded";
                    } catch (CircuitOpenException e) {
                        return "failed-fast";
                    } catch (RuntimeException e) {
                        return "error: " + e.getClass().getSimpleName();
                    }
                }));
            }
            int succeeded = 0;
            int failedFast = 0;
            List<String> other = new ArrayList<>();
            for (Future<String> f : results) {
                String r = f.get(10, TimeUnit.SECONDS);
                if (r.equals("succeeded")) succeeded++;
                else if (r.equals("failed-fast")) failedFast++;
                else other.add(r);
            }
            int calls = inventory.totalCalls() - before;
            boolean single = calls == 1 && succeeded == 1 && failedFast == n - 1;
            log.info("Half-open race: {} requests, {} inventory calls, {} succeeded, {} failed fast: {}", n, calls,
                    succeeded, failedFast, single ? "one trial call" : "NOT one trial call");
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("requests", n);
            body.put("inventoryCalls", calls);
            body.put("succeeded", succeeded);
            body.put("failedFast", failedFast);
            body.put("errors", new ArrayList<>(new HashSet<>(other)));
            body.put("singleTrial", single);
            body.put("state", circuit.current().state().name());
            return body;
        } finally {
            inventory.setAnswerDelayMs(0);
            pool.shutdownNow();
        }
    }
}
