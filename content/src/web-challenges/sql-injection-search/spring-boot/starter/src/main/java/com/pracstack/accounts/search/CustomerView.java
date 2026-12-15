package com.pracstack.accounts.search;

import org.springframework.jdbc.core.RowMapper;

/** One customer as the API returns it: { "id", "name", "city", "email", "signedUp" }. */
public record CustomerView(long id, String name, String city, String email, String signedUp) {
    /**
     * Maps a row with the columns id, name, city, email and signed_up (in any order).
     * {@code jdbc.query(sql, CustomerView.ROW_MAPPER, args...)}
     */
    public static final RowMapper<CustomerView> ROW_MAPPER = (rs, rowNum) -> new CustomerView(
            rs.getLong("id"),
            rs.getString("name"),
            rs.getString("city"),
            rs.getString("email"),
            rs.getString("signed_up"));
}
