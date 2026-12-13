package com.pracstack.accounts.diagnostics;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Records the text of every SQL statement sent to the database (prepared or plain),
 * prints it to the Output tab, and keeps the statements of the last search request
 * for GET /api/_diagnostics/last-search.
 */
public final class SqlCapture {
    /** The last search request: its path, its q parameter and the SQL text it sent. */
    public record LastSearch(String path, String q, List<String> statements) {
        /** True when the letters and digits of q (at least three) appear in the text of a statement. */
        public boolean searchTermInSql() {
            String term = lettersAndDigits(q);
            return term.length() >= 3 && statements.stream().anyMatch(sql -> lettersAndDigits(sql).contains(term));
        }
    }

    private static final ThreadLocal<List<String>> CURRENT = new ThreadLocal<>();
    private static volatile LastSearch last;

    private SqlCapture() {}

    static void statement(String sql) {
        System.out.println("SQL: " + sql);
        List<String> current = CURRENT.get();
        if (current != null) current.add(sql);
    }

    static void begin() {
        CURRENT.set(new ArrayList<>());
    }

    static void end(String path, String q) {
        List<String> statements = CURRENT.get();
        CURRENT.remove();
        last = new LastSearch(path, q, statements == null ? List.of() : List.copyOf(statements));
    }

    static LastSearch last() {
        return last;
    }

    private static String lettersAndDigits(String text) {
        return text == null ? "" : text.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "");
    }
}
