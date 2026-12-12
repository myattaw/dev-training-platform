package com.pracstack.bank.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.math.BigDecimal;

/** A customer account. Ids are assigned by the seed data. */
@Entity
public class Account {
    @Id
    private Long id;

    @Column(nullable = false, length = 100)
    private String owner;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal balance;

    protected Account() {
        // for JPA
    }

    public Long getId() {
        return id;
    }

    public String getOwner() {
        return owner;
    }

    public BigDecimal getBalance() {
        return balance;
    }

    /** Subtracts the amount. It does NOT check the balance: check before you debit. */
    public void debit(BigDecimal amount) {
        balance = balance.subtract(amount);
    }

    /** Adds the amount. */
    public void credit(BigDecimal amount) {
        balance = balance.add(amount);
    }
}
