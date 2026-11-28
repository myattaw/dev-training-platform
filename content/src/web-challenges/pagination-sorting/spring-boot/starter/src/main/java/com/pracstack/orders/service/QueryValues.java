package com.pracstack.orders.service;

/**
 * Reading raw query-string values, provided by PracStack (you do not write it).
 * Deciding defaults, ranges and error messages is your part.
 */
public final class QueryValues {
    private QueryValues() {}

    /**
     * The value without surrounding spaces, or {@code null} when it is missing
     * ({@code null}) or blank ({@code ""}, {@code "  "}): a blank parameter counts as missing.
     */
    public static String clean(String raw) {
        return raw == null || raw.isBlank() ? null : raw.trim();
    }

    /**
     * The whole number written in {@code text} ({@code "12"}, {@code "-1"}), or {@code null} when
     * it is not one ({@code "abc"}, {@code "1.5"}, {@code "1e3"}, {@code null}) or does not fit in
     * an {@code int}. Call it on a cleaned value.
     */
    public static Integer wholeNumber(String text) {
        if (text == null || !text.matches("-?[0-9]{1,10}")) return null;
        long value = Long.parseLong(text);
        return value < Integer.MIN_VALUE || value > Integer.MAX_VALUE ? null : (int) value;
    }
}
