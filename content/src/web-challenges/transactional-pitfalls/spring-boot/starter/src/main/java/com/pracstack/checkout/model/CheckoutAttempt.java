package com.pracstack.checkout.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** A failed checkout kept for the fraud team (outcome PAYMENT_DECLINED). */
@Entity
@Table(name = "checkout_attempts")
public class CheckoutAttempt {
    public static final String PAYMENT_DECLINED = "PAYMENT_DECLINED";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 50)
    private String customerId;

    @Column(nullable = false, length = 30)
    private String outcome;

    @Column(nullable = false, length = 100)
    private String reason;

    protected CheckoutAttempt() {
    }

    public CheckoutAttempt(String customerId, String outcome, String reason) {
        this.customerId = customerId;
        this.outcome = outcome;
        this.reason = reason;
    }

    public Long getId() {
        return id;
    }

    public String getCustomerId() {
        return customerId;
    }

    public String getOutcome() {
        return outcome;
    }

    public String getReason() {
        return reason;
    }
}
