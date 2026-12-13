package com.pracstack.shipping.probe;

import com.pracstack.shipping.carrier.CarrierClient;
import com.pracstack.shipping.carrier.CarrierException;
import com.pracstack.shipping.carrier.CarrierMode;
import com.pracstack.shipping.carrier.CarrierQuote;
import com.pracstack.shipping.carrier.FakeCarrier;
import com.pracstack.shipping.quote.QuoteService;
import com.pracstack.shipping.quote.ShippingQuote;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Test-only endpoints added by PracStack for task tests (not part of the
 * assignment): they call one step directly, so each step can be checked on its own.
 */
@RestController
public class TaskProbesController {
    private final CarrierClient client;
    private final FakeCarrier carrier;
    private final QuoteService quotes;
    private final ExecutorService calls = Executors.newCachedThreadPool(r -> {
        Thread t = new Thread(r, "probe");
        t.setDaemon(true);
        return t;
    });

    public TaskProbesController(CarrierClient client, FakeCarrier carrier, QuoteService quotes) {
        this.client = client;
        this.carrier = carrier;
        this.quotes = quotes;
    }

    /** CarrierClient.fetchQuote(zip, weightKg, timeoutMs) with the carrier in the given mode. */
    @PostMapping("/__probe/carrier-fetch")
    public Map<String, Object> carrierFetch(@RequestParam String zip, @RequestParam int weightKg,
            @RequestParam long timeoutMs, @RequestParam String mode) {
        CarrierMode previous = carrier.mode();
        carrier.setMode(CarrierMode.valueOf(mode.toUpperCase(Locale.ROOT)));
        long started = System.nanoTime();
        Map<String, Object> body = new LinkedHashMap<>();
        try {
            Future<CarrierQuote> call = calls.submit(() -> client.fetchQuote(zip, weightKg, Duration.ofMillis(timeoutMs)));
            try {
                body.put("result", "quote");
                body.put("amount", call.get(4, TimeUnit.SECONDS).amount());
            } catch (TimeoutException e) {
                body.put("result", "still-waiting");
            } catch (ExecutionException e) {
                body.put("result", e.getCause() instanceof CarrierException ? "carrier-error" : "other-error");
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                body.put("result", "interrupted");
            }
        } finally {
            carrier.setMode(previous);
        }
        long ms = (System.nanoTime() - started) / 1_000_000;
        body.put("elapsedMs", ms);
        body.put("withinTimeout", ms <= timeoutMs + 400);
        return body;
    }

    /** QuoteService.fallback(zip, weightKg). */
    @PostMapping("/__probe/fallback")
    public ShippingQuote fallback(@RequestParam String zip, @RequestParam int weightKg) {
        return quotes.fallback(zip, weightKg);
    }
}
