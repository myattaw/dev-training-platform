package com.pracstack.shipping.quote;

import com.pracstack.shipping.carrier.CarrierQuote;
import java.math.BigDecimal;

/**
 * A shipping quote, the JSON shape of GET /api/shipping-quotes (provided).
 * {@code source} is "carrier", "last-known" or "flat-rate"; only "carrier" is exact.
 */
public record ShippingQuote(String zip, int weightKg, BigDecimal amount, String currency, boolean estimated,
        String source) {

    /** The carrier's own rate. */
    public static ShippingQuote fromCarrier(String zip, int weightKg, CarrierQuote quote) {
        return new ShippingQuote(zip, weightKg, quote.amount(), "USD", false, "carrier");
    }

    /** An estimate: the last rate the carrier gave for this ZIP code and weight. */
    public static ShippingQuote lastKnown(String zip, int weightKg, BigDecimal amount) {
        return new ShippingQuote(zip, weightKg, amount, "USD", true, "last-known");
    }

    /** An estimate: the published flat rate. */
    public static ShippingQuote flatRate(String zip, int weightKg) {
        return new ShippingQuote(zip, weightKg, FlatRate.forWeight(weightKg), "USD", true, "flat-rate");
    }
}
