package com.pracstack.shipping.diagnostics;

import com.pracstack.shipping.carrier.CarrierClient;
import com.pracstack.shipping.carrier.CarrierException;
import com.pracstack.shipping.carrier.CarrierMode;
import com.pracstack.shipping.carrier.FakeCarrier;
import com.pracstack.shipping.quote.QuoteService;
import java.time.Duration;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Diagnostics (provided, read-only):
 * <ul>
 *   <li>POST /api/_diagnostics/carrier-mode?mode=hanging switches the fake carrier
 *       (healthy, slow, hanging, failing, unreachable).</li>
 *   <li>GET /api/_diagnostics/last-quote: how long the last quote took and whether it
 *       stayed within the budget.</li>
 *   <li>POST /api/_diagnostics/connect-check: calls CarrierClient.fetchQuote with a
 *       3-second timeout against an address that never completes the connection, and
 *       reports whether the connect timeout ended it quickly.</li>
 * </ul>
 */
@RestController
public class DiagnosticsController {
    /** A connect to an unreachable carrier must give up within this time. */
    static final long CONNECT_LIMIT_MS = 1200;

    private static final Logger log = LoggerFactory.getLogger("diagnostics");

    private final FakeCarrier carrier;
    private final CarrierClient client;
    private final QuoteTimings timings;
    private final ExecutorService checks = Executors.newCachedThreadPool(r -> {
        Thread t = new Thread(r, "connect-check");
        t.setDaemon(true);
        return t;
    });

    public DiagnosticsController(FakeCarrier carrier, CarrierClient client, QuoteTimings timings) {
        this.carrier = carrier;
        this.client = client;
        this.timings = timings;
    }

    @PostMapping("/api/_diagnostics/carrier-mode")
    public ResponseEntity<Map<String, Object>> carrierMode(@RequestParam(required = false) String mode) {
        CarrierMode parsed;
        try {
            parsed = CarrierMode.valueOf(String.valueOf(mode).toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("message", "Unknown mode.", "modes",
                    Arrays.stream(CarrierMode.values()).map(m -> m.name().toLowerCase(Locale.ROOT)).toList()));
        }
        carrier.setMode(parsed);
        return ResponseEntity.ok(Map.of("mode", parsed.name().toLowerCase(Locale.ROOT)));
    }

    @GetMapping("/api/_diagnostics/last-quote")
    public ResponseEntity<Map<String, Object>> lastQuote() {
        QuoteTimings.LastQuote last = timings.last();
        if (last == null) return ResponseEntity.status(404).body(Map.of("message", "No quote has been measured yet."));
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("zip", last.zip());
        body.put("weightKg", last.weightKg());
        body.put("outcome", last.outcome());
        body.put("durationMs", last.durationMs());
        body.put("budgetMs", QuoteService.QUOTE_BUDGET.toMillis());
        body.put("limitMs", QuoteTimings.LIMIT_MS);
        body.put("withinBudget", last.durationMs() <= QuoteTimings.LIMIT_MS);
        body.put("carrierMode", last.carrierMode().name().toLowerCase(Locale.ROOT));
        body.put("carrierRequests", last.carrierRequests());
        return ResponseEntity.ok(body);
    }

    @PostMapping("/api/_diagnostics/connect-check")
    public Map<String, Object> connectCheck() {
        CarrierMode previous = carrier.mode();
        carrier.setMode(CarrierMode.UNREACHABLE);
        long started = System.nanoTime();
        String outcome;
        try {
            Future<?> call = checks.submit(() -> client.fetchQuote("10001", 1, Duration.ofSeconds(3)));
            try {
                call.get(4, TimeUnit.SECONDS);
                outcome = "quote";
            } catch (TimeoutException e) {
                outcome = "still-waiting";
            } catch (java.util.concurrent.ExecutionException e) {
                outcome = e.getCause() instanceof CarrierException ? "carrier-error"
                        : "error: " + e.getCause().getClass().getSimpleName();
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                outcome = "interrupted";
            }
        } finally {
            carrier.setMode(previous);
        }
        long ms = (System.nanoTime() - started) / 1_000_000;
        boolean failedFast = outcome.equals("carrier-error") && ms <= CONNECT_LIMIT_MS;
        log.info("Connect check: {} after {} ms (limit {} ms): {}", outcome, ms, CONNECT_LIMIT_MS,
                failedFast ? "OK" : "TOO SLOW");
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("outcome", outcome);
        body.put("elapsedMs", ms);
        body.put("limitMs", CONNECT_LIMIT_MS);
        body.put("failedFast", failedFast);
        return body;
    }
}
