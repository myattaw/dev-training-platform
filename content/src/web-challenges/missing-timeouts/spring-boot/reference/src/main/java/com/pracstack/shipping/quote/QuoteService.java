package com.pracstack.shipping.quote;

// BEGIN EDITABLE: imports
import com.pracstack.shipping.carrier.CarrierClient;
import com.pracstack.shipping.carrier.CarrierException;
import com.pracstack.shipping.carrier.CarrierQuote;
// END EDITABLE: imports
import java.time.Duration;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/** Shipping quotes for the checkout page. */
@Service
public class QuoteService {
    /** The whole quote, every attempt included, must fit in this budget. */
    public static final Duration QUOTE_BUDGET = Duration.ofMillis(800);
    /** Attempts per quote: the carrier sometimes drops a connection, and a second try usually works. */
    public static final int MAX_ATTEMPTS = 2;

    private static final Logger log = LoggerFactory.getLogger(QuoteService.class);

    private final CarrierClient carrier;
    private final LastKnownQuotes lastKnown;

    public QuoteService(CarrierClient carrier, LastKnownQuotes lastKnown) {
        this.carrier = carrier;
        this.lastKnown = lastKnown;
    }

    /** The quote for a parcel: the carrier's rate, or an estimate when the carrier cannot answer in time. */
    public ShippingQuote quote(String zip, int weightKg) {
        // BEGIN EDITABLE: quote-within-budget
        long deadline = System.nanoTime() + QUOTE_BUDGET.toNanos();
        for (int attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
            Duration remaining = Duration.ofNanos(deadline - System.nanoTime());
            if (remaining.toMillis() < 50) break; // no time left for another attempt
            try {
                CarrierQuote carrierQuote = carrier.fetchQuote(zip, weightKg, remaining);
                lastKnown.remember(zip, weightKg, carrierQuote.amount());
                return ShippingQuote.fromCarrier(zip, weightKg, carrierQuote);
            } catch (CarrierException e) {
                log.warn("Carrier attempt {} of {} failed: {}", attempt, MAX_ATTEMPTS, e.getMessage());
            }
        }
        return fallback(zip, weightKg);
        // END EDITABLE: quote-within-budget
    }

    /** The estimate given when the carrier has no answer in time: the last known rate, or the flat rate. */
    public ShippingQuote fallback(String zip, int weightKg) {
        // BEGIN EDITABLE: fallback-quote
        return lastKnown.find(zip, weightKg)
                .map(amount -> ShippingQuote.lastKnown(zip, weightKg, amount))
                .orElseGet(() -> ShippingQuote.flatRate(zip, weightKg));
        // END EDITABLE: fallback-quote
    }
}
