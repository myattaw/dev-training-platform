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
        // Amounts are already whole cents: setScale(2) pads "0.3" to "0.30" and fails loudly
        // (ArithmeticException) instead of silently rounding an amount that is not.
        return amount.setScale(2, RoundingMode.UNNECESSARY).toPlainString();
        // END EDITABLE: format
    }
}
