package com.pracstack.accounts.search;

// BEGIN EDITABLE: imports
import java.util.List;
import java.util.Locale;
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
        String sql = "SELECT id, name, city, email, signed_up FROM customers"
                + " WHERE LOWER(name) LIKE '" + pattern + "'"
                + " ORDER BY " + orderBy + ", id";
        return jdbc.query(sql, CustomerView.ROW_MAPPER);
        // END EDITABLE: bound-search-query
    }

    /** The LIKE pattern for "name contains q", lowercased (the query compares LOWER(name)). */
    static String likePattern(String q) {
        // BEGIN EDITABLE: escape-like-wildcards
        return "%" + q.toLowerCase(Locale.ROOT) + "%";
        // END EDITABLE: escape-like-wildcards
    }

    /** The ORDER BY clause (without the words ORDER BY) for the sort and dir request parameters. */
    static String orderByClause(String sort, String dir) {
        // BEGIN EDITABLE: sort-allow-list
        return sort + " " + dir;
        // END EDITABLE: sort-allow-list
    }
}
