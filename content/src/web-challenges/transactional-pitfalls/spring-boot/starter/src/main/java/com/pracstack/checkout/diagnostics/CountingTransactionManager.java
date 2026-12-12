package com.pracstack.checkout.diagnostics;

import jakarta.persistence.EntityManagerFactory;
import org.springframework.orm.jpa.JpaTransactionManager;
import org.springframework.transaction.support.DefaultTransactionStatus;

/**
 * Diagnostics (provided, read-only): the usual JPA transaction manager, which
 * also records every physical commit and rollback in the TransactionLog. A
 * method that joins an existing transaction does not commit on its own, so it
 * is not counted; REQUIRES_NEW starts (and ends) a physical transaction of its own.
 */
public class CountingTransactionManager extends JpaTransactionManager {
    private final TransactionLog transactions;

    public CountingTransactionManager(EntityManagerFactory emf, TransactionLog transactions) {
        super(emf);
        this.transactions = transactions;
    }

    @Override
    protected void doCommit(DefaultTransactionStatus status) {
        super.doCommit(status);
        transactions.record("commit");
    }

    @Override
    protected void doRollback(DefaultTransactionStatus status) {
        super.doRollback(status);
        transactions.record("rollback");
    }
}
