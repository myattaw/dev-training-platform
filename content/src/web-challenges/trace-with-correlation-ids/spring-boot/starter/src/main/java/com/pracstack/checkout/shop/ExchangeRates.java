package com.pracstack.checkout.shop;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Currency;
import java.util.Map;
import org.springframework.stereotype.Component;

/** Today's exchange rates, per 1 USD (provided, read-only). */
@Component
public class ExchangeRates {
    private static final Map<String, BigDecimal> PER_USD = Map.of(
            "USD", BigDecimal.ONE,
            "EUR", new BigDecimal("0.92"),
            "GBP", new BigDecimal("0.79"),
            "JPY", new BigDecimal("151.20"),
            "KWD", new BigDecimal("0.3071"));

    public boolean supports(String currency) {
        return currency != null && PER_USD.containsKey(currency);
    }

    public BigDecimal rate(String currency) {
        return PER_USD.get(currency);
    }

    /** The number of decimals of a currency: 2 for USD, 0 for JPY, 3 for KWD (ISO 4217). */
    public int fractionDigits(String currency) {
        return Currency.getInstance(currency).getDefaultFractionDigits();
    }

    /** A USD amount in `currency`, rounded half up to the currency's number of decimals. */
    public BigDecimal convert(BigDecimal usd, String currency) {
        return usd.multiply(rate(currency)).setScale(fractionDigits(currency), RoundingMode.HALF_UP);
    }
}
