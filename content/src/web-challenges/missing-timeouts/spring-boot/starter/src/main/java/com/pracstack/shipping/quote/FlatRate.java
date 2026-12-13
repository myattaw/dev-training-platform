package com.pracstack.shipping.quote;

import java.math.BigDecimal;

/** The published flat shipping rate, used when no carrier rate is available (provided). */
public final class FlatRate {
    private FlatRate() {}

    /** 9.99 + 2.00 per kg. */
    public static BigDecimal forWeight(int weightKg) {
        return new BigDecimal("9.99").add(new BigDecimal("2.00").multiply(BigDecimal.valueOf(weightKg)));
    }
}
