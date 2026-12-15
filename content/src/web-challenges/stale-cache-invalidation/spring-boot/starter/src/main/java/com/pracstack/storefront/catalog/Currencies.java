package com.pracstack.storefront.catalog;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Map;

/** The currencies the storefront shows prices in, with fixed rates (provided). */
public final class Currencies {
    /** Every supported currency code. */
    public static final List<String> SUPPORTED = List.of("USD", "EUR", "GBP");

    private static final Map<String, BigDecimal> RATES_FROM_USD = Map.of(
            "USD", BigDecimal.ONE,
            "EUR", new BigDecimal("0.92"),
            "GBP", new BigDecimal("0.79"));

    private Currencies() {}

    /** A US dollar price in the currency, rounded half up to cents. */
    public static BigDecimal convert(BigDecimal priceUsd, String currency) {
        return priceUsd.multiply(RATES_FROM_USD.get(currency)).setScale(2, RoundingMode.HALF_UP);
    }
}
