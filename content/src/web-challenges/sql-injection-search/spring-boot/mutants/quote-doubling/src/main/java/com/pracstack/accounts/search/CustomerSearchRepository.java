package com.pracstack.accounts.search;

// BEGIN EDITABLE: imports
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
// END EDITABLE: imports

/**
 * The customer search behind GET /api/customers/search?q=...&sort=...&dir=...
 * Table customers: id, name, city, email, signed_up.
 */
@Repository
public class CustomerSearchRepository {
    private final JdbcTemplate jdbc;

    public CustomerSearchRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Customers whose name contains q (ignoring case), in the requested order. */
    public List<CustomerView> search(String q, String sort, String dir) {
        String pattern = likePattern(q);
        String orderBy = orderByClause(sort, dir);
        // BEGIN EDITABLE: bound-search-query
        // The value travels as a bind parameter (?): the database never parses it as SQL.
        // orderBy is built from the allow-list only, so it is safe to concatenate.
        String sql = "SELECT id, name, city, email, signed_up FROM customers"
                + " WHERE LOWER(name) LIKE '" + pattern.replace("'", "''") + "' ESCAPE '\\'"
                + " ORDER BY " + orderBy + ", id";
        return jdbc.query(sql, CustomerView.ROW_MAPPER);
        // END EDITABLE: bound-search-query
    }

    /** The LIKE pattern for "name contains q", lowercased (the query compares LOWER(name)). */
    static String likePattern(String q) {
        // BEGIN EDITABLE: escape-like-wildcards
        // Escape the escape character first, then the two wildcards: they are literal characters.
        String literal = q.toLowerCase(Locale.ROOT)
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
        return "%" + literal + "%";
        // END EDITABLE: escape-like-wildcards
    }

    /** The ORDER BY clause (without the words ORDER BY) for the sort and dir request parameters. */
    static String orderByClause(String sort, String dir) {
        // BEGIN EDITABLE: sort-allow-list
        // Identifiers and keywords cannot be bind parameters: map the request values to SQL we wrote.
        String column = Map.of("name", "name", "city", "city", "signedUp", "signed_up").get(sort);
        if (column == null) {
            throw new InvalidSearchException("sort must be one of: name, city, signedUp.");
        }
        String direction = switch (dir.toLowerCase(Locale.ROOT)) {
            case "asc" -> "ASC";
            case "desc" -> "DESC";
            default -> throw new InvalidSearchException("dir must be asc or desc.");
        };
        return column + " " + direction;
        // END EDITABLE: sort-allow-list
    }
}
