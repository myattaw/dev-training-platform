package com.pracstack.catalog.model;

// BEGIN EDITABLE: imports
import com.pracstack.catalog.feed.FeedRow;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.SequenceGenerator;
import jakarta.persistence.Table;
import java.math.BigDecimal;
// END EDITABLE: imports

/** A catalog product. The SKU is unique. */
@Entity
@Table(name = "product")
public class Product {
    // BEGIN EDITABLE: id-generation
    // Ids come from a database sequence, 50 at a time: Hibernate knows the id
    // before the INSERT, so it can send the inserts in JDBC batches.
    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "product_seq")
    @SequenceGenerator(name = "product_seq", sequenceName = "product_seq", allocationSize = 50)
    private Long id;
    // END EDITABLE: id-generation

    @Column(nullable = false, unique = true, length = 40)
    private String sku;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(name = "unit_price", nullable = false, precision = 10, scale = 2)
    private BigDecimal unitPrice;

    @Column(nullable = false)
    private int stock;

    protected Product() {}

    public Product(String sku, String name, BigDecimal unitPrice, int stock) {
        this.sku = sku;
        this.name = name;
        this.unitPrice = unitPrice;
        this.stock = stock;
    }

    /** A new product from a (valid) feed row; the name is trimmed. */
    public static Product from(FeedRow row) {
        return new Product(row.sku(), row.name().strip(), row.unitPrice(), row.stock());
    }

    public Long getId() {
        return id;
    }

    public String getSku() {
        return sku;
    }

    public String getName() {
        return name;
    }

    public BigDecimal getUnitPrice() {
        return unitPrice;
    }

    public int getStock() {
        return stock;
    }
}
