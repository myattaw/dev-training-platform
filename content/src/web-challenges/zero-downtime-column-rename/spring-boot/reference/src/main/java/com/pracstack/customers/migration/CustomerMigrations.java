package com.pracstack.customers.migration;

// BEGIN EDITABLE: imports
import com.pracstack.customers.rollout.MigrationContext;
import org.springframework.stereotype.Component;
// END EDITABLE: imports

/**
 * The schema change of this release, as three steps the provided MigrationRunner runs when the
 * deploy pipeline (here: POST /api/_diagnostics/migrate/{step}) asks for them:
 *
 * 1. expand   before release 2 is rolled out, while release 1 serves all traffic;
 * 2. backfill while both releases run, and again after release 1 is retired (repeatable);
 * 3. contract after release 1 is retired and every row is in sync.
 *
 * The table before this release: customers(id BIGINT identity, name VARCHAR(100) NOT NULL,
 * phone VARCHAR(30) NOT NULL). H2 SQL.
 */
@Component
public class CustomerMigrations {

    /** Rows per backfill UPDATE. 3 so you can watch the batches on 7 customers; production uses 1,000. */
    public static final int BACKFILL_BATCH_SIZE = 3;

    /** Step 1: runs once, on release 1's schema, while release 1 is serving traffic. */
    public void expand(MigrationContext db) {
        // BEGIN EDITABLE: expand-migration
        // Additive and nullable: release 1 never mentions the column, and its INSERTs leave it NULL.
        db.execute("ALTER TABLE customers ADD COLUMN phone_number VARCHAR(30)");
        // END EDITABLE: expand-migration
    }

    /** Step 2: copies `phone` into `phone_number`. Runs any number of times between expand and contract. */
    public void backfill(MigrationContext db) {
        // BEGIN EDITABLE: backfill-migration
        // Only rows out of sync (never copied, or changed by release 1 since): a re-run touches nothing else.
        while (true) {
            int updated = db.update("UPDATE customers SET phone_number = phone WHERE id IN ("
                    + "SELECT id FROM customers WHERE phone_number IS NULL OR phone_number <> phone "
                    + "ORDER BY id LIMIT ?)", BACKFILL_BATCH_SIZE);
            if (updated == 0) {
                break;
            }
        }
        // END EDITABLE: backfill-migration
    }

    /** Step 3: runs once, after release 1 was retired and every row is in sync. */
    public void contract(MigrationContext db) {
        // BEGIN EDITABLE: contract-migration
        db.execute("ALTER TABLE customers DROP COLUMN phone");
        // END EDITABLE: contract-migration
    }
}
