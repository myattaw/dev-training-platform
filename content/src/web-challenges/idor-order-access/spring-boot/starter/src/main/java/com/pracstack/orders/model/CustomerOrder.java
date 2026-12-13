package com.pracstack.orders.model;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** An order placed in the web shop. {@code customer} is the username of the customer who placed it. */
@Entity
@Table(name = "customer_orders")
public class CustomerOrder {
    @Id
    private Long id;

    private String orderNumber;
    private String customer;
    private String status;
    private String shippingAddress;
    private int totalCents;

    protected CustomerOrder() {}

    public Long getId() {
        return id;
    }

    public String getOrderNumber() {
        return orderNumber;
    }

    /** Username of the customer who owns the order. */
    public String getCustomer() {
        return customer;
    }

    public String getStatus() {
        return status;
    }

    public String getShippingAddress() {
        return shippingAddress;
    }

    public void setShippingAddress(String shippingAddress) {
        this.shippingAddress = shippingAddress;
    }

    public int getTotalCents() {
        return totalCents;
    }
}
