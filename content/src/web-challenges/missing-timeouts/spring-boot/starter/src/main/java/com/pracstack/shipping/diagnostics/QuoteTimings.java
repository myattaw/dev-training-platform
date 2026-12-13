package com.pracstack.shipping.diagnostics;

import com.pracstack.shipping.carrier.CarrierMode;
import com.pracstack.shipping.quote.QuoteService;
import org.springframework.stereotype.Component;

/** Diagnostics (provided): how long the last quote took, measured in the application. */
@Component
public class QuoteTimings {
    /** The quote budget, plus 300 ms for the rest of the request (and a slow machine). */
    public static final long LIMIT_MS = QuoteService.QUOTE_BUDGET.toMillis() + 300;

    /** The last quote request. */
    public record LastQuote(String zip, int weightKg, String outcome, long durationMs, CarrierMode carrierMode,
            int carrierRequests) {}

    private volatile LastQuote last;

    public void record(String zip, int weightKg, String outcome, long durationMs, CarrierMode mode,
            int carrierRequests) {
        last = new LastQuote(zip, weightKg, outcome, durationMs, mode, carrierRequests);
    }

    public LastQuote last() {
        return last;
    }
}
