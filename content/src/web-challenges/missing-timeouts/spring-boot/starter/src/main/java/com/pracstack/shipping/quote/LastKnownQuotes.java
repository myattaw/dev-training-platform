package com.pracstack.shipping.quote;

import java.math.BigDecimal;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

/** The last rate the carrier gave for each ZIP code and weight (provided, in memory). */
@Component
public class LastKnownQuotes {
    private final Map<String, BigDecimal> amounts = new ConcurrentHashMap<>();

    public void remember(String zip, int weightKg, BigDecimal amount) {
        amounts.put(zip + "/" + weightKg, amount);
    }

    public Optional<BigDecimal> find(String zip, int weightKg) {
        return Optional.ofNullable(amounts.get(zip + "/" + weightKg));
    }
}
