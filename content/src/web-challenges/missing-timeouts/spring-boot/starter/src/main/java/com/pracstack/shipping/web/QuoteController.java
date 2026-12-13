package com.pracstack.shipping.web;

import com.pracstack.shipping.carrier.FakeCarrier;
import com.pracstack.shipping.diagnostics.QuoteTimings;
import com.pracstack.shipping.quote.QuoteService;
import com.pracstack.shipping.quote.ShippingQuote;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** GET /api/shipping-quotes (provided): validation, timing, and the call to QuoteService. */
@RestController
public class QuoteController {
    private static final Logger log = LoggerFactory.getLogger("quotes");

    private final QuoteService quotes;
    private final QuoteTimings timings;
    private final FakeCarrier carrier;

    public QuoteController(QuoteService quotes, QuoteTimings timings, FakeCarrier carrier) {
        this.quotes = quotes;
        this.timings = timings;
        this.carrier = carrier;
    }

    @GetMapping("/api/shipping-quotes")
    public ResponseEntity<?> quote(@RequestParam(required = false) String zip,
            @RequestParam(required = false) String weightKg) {
        Map<String, List<String>> errors = new LinkedHashMap<>();
        if (zip == null || !zip.matches("\\d{5}")) errors.put("zip", List.of("ZIP code must be 5 digits."));
        int weight = 0;
        if (weightKg == null || !weightKg.matches("\\d{1,2}")
                || (weight = Integer.parseInt(weightKg)) < 1 || weight > 30) {
            errors.put("weightKg", List.of("Weight must be a whole number of kg from 1 to 30."));
        }
        if (!errors.isEmpty()) return ResponseEntity.badRequest().body(Map.of("errors", errors));

        long started = System.nanoTime();
        int carrierRequestsBefore = carrier.requestCount();
        String outcome = "error";
        try {
            ShippingQuote quote = quotes.quote(zip, weight);
            outcome = quote.source();
            return ResponseEntity.ok(quote);
        } finally {
            long ms = (System.nanoTime() - started) / 1_000_000;
            int carrierRequests = carrier.requestCount() - carrierRequestsBefore;
            timings.record(zip, weight, outcome, ms, carrier.mode(), carrierRequests);
            log.info("Quote {} / {} kg: {} in {} ms (carrier mode {}, carrier requests {}){}", zip, weight, outcome,
                    ms, carrier.mode(), carrierRequests, ms > QuoteTimings.LIMIT_MS ? " OVER BUDGET" : "");
        }
    }
}
