package com.pracstack.shipping.carrier;

import java.math.BigDecimal;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** A rate from the carrier (provided). */
public record CarrierQuote(BigDecimal amount) {
    private static final Pattern AMOUNT = Pattern.compile("\"amount\"\\s*:\\s*([0-9]+(?:\\.[0-9]+)?)");

    /** Reads the carrier's JSON answer, e.g. {"carrier":"ParcelCo","currency":"USD","amount":16.25}. */
    public static CarrierQuote parse(String json) {
        Matcher m = AMOUNT.matcher(json);
        if (!m.find()) throw new CarrierException("the carrier's answer has no amount: " + json);
        return new CarrierQuote(new BigDecimal(m.group(1)));
    }
}
