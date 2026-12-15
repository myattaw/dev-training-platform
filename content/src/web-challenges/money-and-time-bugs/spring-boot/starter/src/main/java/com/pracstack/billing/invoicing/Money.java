package com.pracstack.billing.invoicing;

// BEGIN EDITABLE: imports
import java.math.BigDecimal;
import java.math.RoundingMode;
// END EDITABLE: imports

/** How money is written in JSON (contract: "Money in JSON"). */
public final class Money {
    private Money() {
    }

    /** An amount as a JSON string, e.g. "19.99". */
    public static String format(BigDecimal amount) {
        // BEGIN EDITABLE: format
        return Double.toString(amount.doubleValue());
        // END EDITABLE: format
    }
}
