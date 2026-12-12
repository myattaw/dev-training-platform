package com.pracstack.checkout.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Loyalty points of a customer. Not every customer has an account. */
@Entity
@Table(name = "loyalty_accounts")
public class LoyaltyAccount {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 50)
    private String customerId;

    @Column(nullable = false)
    private int points;

    protected LoyaltyAccount() {
    }

    public LoyaltyAccount(String customerId, int points) {
        this.customerId = customerId;
        this.points = points;
    }

    public String getCustomerId() {
        return customerId;
    }

    public int getPoints() {
        return points;
    }

    public void addPoints(int earned) {
        this.points += earned;
    }
}
