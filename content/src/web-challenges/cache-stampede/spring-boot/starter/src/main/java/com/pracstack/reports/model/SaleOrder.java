package com.pracstack.reports.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.math.BigDecimal;

/** One sale, in one sales region. */
@Entity
public class SaleOrder {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 20)
    private String region;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;

    protected SaleOrder() {}

    public SaleOrder(String region, BigDecimal amount) {
        this.region = region;
        this.amount = amount;
    }

    public Long getId() { return id; }
    public String getRegion() { return region; }
    public BigDecimal getAmount() { return amount; }
}
