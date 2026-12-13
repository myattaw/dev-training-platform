package com.pracstack.orders.model;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** A line of an order. {@code orderId} is the id of the order it belongs to. */
@Entity
@Table(name = "order_items")
public class OrderItem {
    @Id
    private Long id;

    private Long orderId;
    private String sku;
    private String name;
    private int quantity;
    private int unitPriceCents;

    protected OrderItem() {}

    public Long getId() {
        return id;
    }

    public Long getOrderId() {
        return orderId;
    }

    public String getSku() {
        return sku;
    }

    public String getName() {
        return name;
    }

    public int getQuantity() {
        return quantity;
    }

    public int getUnitPriceCents() {
        return unitPriceCents;
    }
}
