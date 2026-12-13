package com.pracstack.customers.rollout;

/** A rollout step that must not run now (answered with 409 by the diagnostics endpoints). */
public class RolloutRefusedException extends RuntimeException {
    private final String error;
    private final Long unsyncedRows;

    public RolloutRefusedException(String error, String message, Long unsyncedRows) {
        super(message);
        this.error = error;
        this.unsyncedRows = unsyncedRows;
    }

    public String error() {
        return error;
    }

    public Long unsyncedRows() {
        return unsyncedRows;
    }
}
