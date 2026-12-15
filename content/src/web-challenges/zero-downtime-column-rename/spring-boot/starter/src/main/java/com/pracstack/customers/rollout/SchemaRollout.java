package com.pracstack.customers.rollout;

import org.springframework.stereotype.Component;

/**
 * Where the rollout stands (provided, read-only). The MigrationRunner moves it forward.
 *
 * In production, the code that runs after the contract step is a later release (or a feature
 * flag flipped by the deploy). Here one build runs through every phase, so your code asks
 * {@link #oldColumnDropped()} which schema it is running against.
 */
@Component
public class SchemaRollout {

    /** The schema phases, in order. */
    public enum Phase {
        /** Release 1's schema: customers(id, name, phone). */
        RELEASE_1,
        /** Your expand migration ran: the old and the new column may both exist. */
        EXPANDED,
        /** Your contract migration ran: only the new column is left. */
        CONTRACTED
    }

    private volatile Phase phase = Phase.RELEASE_1;
    private volatile boolean legacyRunning = true;

    public Phase phase() {
        return phase;
    }

    /** True once the contract migration ran: from then on, code must not touch `phone`. */
    public boolean oldColumnDropped() {
        return phase == Phase.CONTRACTED;
    }

    /** True while release 1 instances still serve traffic (and write only `phone`). */
    public boolean legacyRunning() {
        return legacyRunning;
    }

    void moveTo(Phase next) {
        this.phase = next;
    }

    void setLegacyRunning(boolean running) {
        this.legacyRunning = running;
    }
}
