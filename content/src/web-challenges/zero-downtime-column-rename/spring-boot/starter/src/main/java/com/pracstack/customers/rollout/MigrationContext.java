package com.pracstack.customers.rollout;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * What a migration step gets to talk to the database (provided, read-only), like the
 * Context of a Flyway Java migration. Every statement is printed to the Output tab, and
 * the MigrationRunner reports the number of rows each update changed.
 */
public final class MigrationContext {
    private static final Logger log = LoggerFactory.getLogger("migration");

    private final JdbcTemplate jdbc;
    private final List<Integer> updateCounts = new ArrayList<>();

    MigrationContext(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Runs a DDL statement (ALTER TABLE, CREATE INDEX, ...). */
    public void execute(String ddl) {
        log.info("DDL: {}", ddl);
        jdbc.execute(ddl);
    }

    /** Runs an UPDATE (or INSERT/DELETE) with `?` parameters and returns the number of rows it changed. */
    public int update(String sql, Object... args) {
        int rows = jdbc.update(sql, args);
        updateCounts.add(rows);
        log.info("update #{} changed {} row(s): {}", updateCounts.size(), rows, sql);
        return rows;
    }

    /** Runs a query whose rows have one column, e.g. `SELECT id FROM customers WHERE ...`. */
    public <T> List<T> queryForList(String sql, Class<T> elementType, Object... args) {
        return jdbc.queryForList(sql, elementType, args);
    }

    /** Runs a query and returns each row as column name → value. */
    public List<Map<String, Object>> queryForList(String sql, Object... args) {
        return jdbc.queryForList(sql, args);
    }

    List<Integer> updateCounts() {
        return updateCounts;
    }
}
