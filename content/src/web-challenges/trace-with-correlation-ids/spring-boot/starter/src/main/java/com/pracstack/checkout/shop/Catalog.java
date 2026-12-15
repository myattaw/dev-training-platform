package com.pracstack.checkout.shop;

import java.math.BigDecimal;
import java.util.Map;
import org.springframework.stereotype.Component;

/** The products and their prices in USD (provided, read-only). */
@Component
public class Catalog {
    private static final Map<String, BigDecimal> PRICES = Map.of(
            "MUG-SET", new BigDecimal("24.50"),
            "GRINDER", new BigDecimal("89.90"),
            "KETTLE", new BigDecimal("64.00"),
            "ESPRESSO", new BigDecimal("1299.00"),
            "SCALE", new BigDecimal("32.00"));

    /** The USD price of a product, or null when the sku is unknown. */
    public BigDecimal priceUsd(String sku) {
        return sku == null ? null : PRICES.get(sku);
    }
}
