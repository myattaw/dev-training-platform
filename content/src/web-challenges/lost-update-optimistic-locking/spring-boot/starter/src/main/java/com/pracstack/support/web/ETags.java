package com.pracstack.support.web;

import java.util.OptionalLong;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Entity tags for versioned records. The ETag of version 3 is {@code "3"},
 * quotes included: that exact text is what clients send back in If-Match.
 */
public final class ETags {
    private static final Pattern VERSION_TAG = Pattern.compile("^\\s*\"(\\d{1,18})\"\\s*$");

    private ETags() {
    }

    /** The ETag of a version: {@code of(3)} is {@code "3"} (with the quotes). */
    public static String of(long version) {
        return "\"" + version + "\"";
    }

    /**
     * The version named by an If-Match value such as {@code "3"}; empty when the
     * value is not exactly one strong version ETag ({@code W/"3"}, {@code 3},
     * {@code *}, {@code "1", "2"} are all empty). Pass a non-null value: a
     * missing header is a different case (428).
     */
    public static OptionalLong parse(String ifMatch) {
        Matcher m = VERSION_TAG.matcher(ifMatch);
        return m.matches() ? OptionalLong.of(Long.parseLong(m.group(1))) : OptionalLong.empty();
    }

    /** True when the If-Match value names exactly this version. */
    public static boolean matches(String ifMatch, long version) {
        OptionalLong parsed = parse(ifMatch);
        return parsed.isPresent() && parsed.getAsLong() == version;
    }
}
