package com.pracstack.storefront.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import java.math.BigDecimal;

/** A product of the catalog. Prices are stored in US dollars. */
@Entity
public class Product {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(nullable = false, length = 30)
    private String category;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal priceUsd;

    protected Product() {}

    public Product(String name, String category, BigDecimal priceUsd) {
        this.name = name;
        this.category = category;
        this.priceUsd = priceUsd;
    }

    public Long getId() { return id; }
    public String getName() { return name; }
    public String getCategory() { return category; }
    public BigDecimal getPriceUsd() { return priceUsd; }

    /** Changes the product (saved when the transaction commits: dirty checking). */
    public void update(String name, String category, BigDecimal priceUsd) {
        this.name = name;
        this.category = category;
        this.priceUsd = priceUsd;
    }
}
