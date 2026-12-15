package com.pracstack.customers.customer;

// BEGIN EDITABLE: imports
import com.pracstack.customers.rollout.SchemaRollout;
import java.sql.PreparedStatement;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;
// END EDITABLE: imports

/**
 * Release 2's data access for customers (plain SQL with JdbcTemplate, so you see every column
 * each statement touches). Release 1 instances keep running next to this code until they are
 * retired, and they read and write only the `phone` column.
 */
@Repository
public class CustomerStore {
    private final JdbcTemplate jdbc;
    private final SchemaRollout rollout;

    public CustomerStore(JdbcTemplate jdbc, SchemaRollout rollout) {
        this.jdbc = jdbc;
        this.rollout = rollout;
    }

    /** The customer with this id, or empty. */
    public Optional<Customer> find(long id) {
        // BEGIN EDITABLE: find-customer
        // While release 1 runs, `phone` is the column every instance writes: read it until the contract.
        String column = rollout.oldColumnDropped() ? "phone_number" : "phone";
        List<Customer> rows = jdbc.query("SELECT id, name, " + column + " FROM customers WHERE id = ?",
                (rs, rowNum) -> new Customer(rs.getLong(1), rs.getString(2), rs.getString(3)), id);
        return rows.stream().findFirst();
        // END EDITABLE: find-customer
    }

    /** Stores a new customer and returns it with its generated id. */
    public Customer insert(String name, String phoneNumber) {
        // BEGIN EDITABLE: insert-customer
        long id = rollout.oldColumnDropped()
                ? insertReturningId("INSERT INTO customers (name, phone_number) VALUES (?, ?)", name, phoneNumber)
                : insertReturningId("INSERT INTO customers (name, phone, phone_number) VALUES (?, ?, ?)", name,
                        phoneNumber, phoneNumber);
        return new Customer(id, name, phoneNumber);
        // END EDITABLE: insert-customer
    }

    /** Changes a customer's phone number; false when there is no such customer. */
    public boolean updatePhoneNumber(long id, String phoneNumber) {
        // BEGIN EDITABLE: update-customer-phone
        if (rollout.oldColumnDropped()) {
            return jdbc.update("UPDATE customers SET phone_number = ? WHERE id = ?", phoneNumber, id) > 0;
        }
        // Dual write: release 1 reads `phone`, so it must see this change too.
        return jdbc.update("UPDATE customers SET phone = ?, phone_number = ? WHERE id = ?", phoneNumber, phoneNumber,
                id) > 0;
        // END EDITABLE: update-customer-phone
    }

    /** Runs an INSERT with `?` parameters and returns the generated id. */
    private long insertReturningId(String sql, Object... args) {
        GeneratedKeyHolder keys = new GeneratedKeyHolder();
        jdbc.update(con -> {
            PreparedStatement ps = con.prepareStatement(sql, new String[] {"id"});
            int index = 1;
            for (Object arg : args) {
                ps.setObject(index++, arg);
            }
            return ps;
        }, keys);
        return keys.getKey().longValue();
    }
}
