package com.pracstack.products.validation;

import java.math.BigDecimal;

/**
 * The number format of this API's price parameters, provided by PracStack (you do
 * not write it).
 *
 * <p>A decimal number is an optional minus sign, one or more digits, and
 * optionally a dot followed by one or more digits: {@code 20}, {@code 19.99},
 * {@code -5}. Nothing else (no spaces, exponents, commas or {@code +}).
 */
public final class DecimalText {
    private DecimalText() {}

    /** The value of {@code text} as an exact decimal, or {@code null} when it is not in that format. */
    public static BigDecimal parse(String text) {
        if (text == null || !text.matches("-?[0-9]+(\\.[0-9]+)?")) return null;
        return new BigDecimal(text);
    }
}
