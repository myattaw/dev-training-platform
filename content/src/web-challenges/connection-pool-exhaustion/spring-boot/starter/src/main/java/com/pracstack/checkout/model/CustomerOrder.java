package com.pracstack.checkout.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;

/**
 * An order placed at checkout. Its status is PENDING_PAYMENT while the payment
 * gateway is asked, then PAID or PAYMENT_FAILED.
 */
@Entity
@Table(name = "customer_order")
public class CustomerOrder {
    public static final String PENDING_PAYMENT = "PENDING_PAYMENT";
    public static final String PAID = "PAID";
    public static final String PAYMENT_FAILED = "PAYMENT_FAILED";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "product_id", nullable = false)
    private long productId;

    @Column(nullable = false)
    private int quantity;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal amount;

    @Column(nullable = false, length = 20)
    private String status = PENDING_PAYMENT;

    @Column(name = "payment_reference", length = 40)
    private String paymentReference;

    protected CustomerOrder() {}

    /** A new order waiting for its payment. */
    public CustomerOrder(long productId, int quantity, BigDecimal amount) {
        this.productId = productId;
        this.quantity = quantity;
        this.amount = amount;
    }

    public void markPaid(String reference) {
        this.status = PAID;
        this.paymentReference = reference;
    }

    public void markPaymentFailed() {
        this.status = PAYMENT_FAILED;
    }

    public Long getId() {
        return id;
    }

    public long getProductId() {
        return productId;
    }

    public int getQuantity() {
        return quantity;
    }

    public BigDecimal getAmount() {
        return amount;
    }

    public String getStatus() {
        return status;
    }

    public String getPaymentReference() {
        return paymentReference;
    }
}
