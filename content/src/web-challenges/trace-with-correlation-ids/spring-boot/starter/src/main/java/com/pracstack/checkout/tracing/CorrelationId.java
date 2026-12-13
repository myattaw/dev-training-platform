package com.pracstack.checkout.tracing;

import java.util.regex.Pattern;

/** The correlation id conventions of the platform (provided, read-only). */
public final class CorrelationId {

    /** The HTTP header that carries the id, in requests and responses. */
    public static final String HEADER = "X-Correlation-Id";

    /** The key of the id in the SLF4J MDC; the log pattern and the log capture read it. */
    public static final String MDC_KEY = "correlationId";

    /**
     * A valid incoming id: 8 to 64 letters, digits or hyphens (a UUID fits). The pattern is not
     * anchored: test the WHOLE value with {@code VALID.matcher(value).matches()}.
     */
    public static final Pattern VALID = Pattern.compile("[A-Za-z0-9-]{8,64}");

    private CorrelationId() {
    }
}
