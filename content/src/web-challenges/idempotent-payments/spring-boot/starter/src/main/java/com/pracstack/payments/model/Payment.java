package com.pracstack.payments.model;

import com.pracstack.payments.processor.ChargeResult;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;

/** A payment attempt and its outcome: status "approved" or "declined". */
@Entity
@Table(name = "payments")
public class Payment {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 50)
    private String orderId;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;

    @Column(nullable = false, length = 3)
    private String currency;

    @Column(nullable = false, length = 20)
    private String status;

    @Column(length = 40)
    private String processorReference;

    @Column(length = 40)
    private String declineReason;

    protected Payment() {
    }

    /** A payment recording what the processor answered. */
    public Payment(String orderId, BigDecimal amount, String currency, ChargeResult charge) {
        this.orderId = orderId;
        this.amount = amount;
        this.currency = currency;
        this.status = charge.approved() ? "approved" : "declined";
        this.processorReference = charge.reference();
        this.declineReason = charge.declineReason();
    }

    public Long getId() {
        return id;
    }

    public String getOrderId() {
        return orderId;
    }

    public BigDecimal getAmount() {
        return amount;
    }

    public String getCurrency() {
        return currency;
    }

    public String getStatus() {
        return status;
    }

    public String getProcessorReference() {
        return processorReference;
    }

    public String getDeclineReason() {
        return declineReason;
    }
}
