package com.pracstack.checkout.shop;

// BEGIN EDITABLE: imports
import java.math.BigDecimal;
import org.springframework.stereotype.Component;
// END EDITABLE: imports

/** Turns amounts into what the payment service expects. */
@Component
public class MoneyConverter {
    private final ExchangeRates rates;

    public MoneyConverter(ExchangeRates rates) {
        this.rates = rates;
    }

    /**
     * The amount in the currency's minor unit, for the payment service: 19.99 USD is 1999.
     * `amount` already has the currency's number of decimals (ExchangeRates.convert rounds it).
     */
    public long toMinorUnits(BigDecimal amount, String currency) {
        // BEGIN EDITABLE: minor-units
        if ("JPY".equals(currency)) {
            return amount.longValueExact();
        }
        return amount.multiply(BigDecimal.valueOf(100)).longValue();
        // END EDITABLE: minor-units
    }
}
