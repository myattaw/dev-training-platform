package com.pracstack.orders.model;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** The invoice of an order (one per order): the customer's billing name and address. */
@Entity
@Table(name = "invoices")
public class Invoice {
    @Id
    private Long id;

    private Long orderId;
    private String invoiceNumber;
    private String billingName;
    private String billingAddress;
    private int totalCents;

    protected Invoice() {}

    public Long getId() {
        return id;
    }

    public Long getOrderId() {
        return orderId;
    }

    public String getInvoiceNumber() {
        return invoiceNumber;
    }

    public String getBillingName() {
        return billingName;
    }

    public String getBillingAddress() {
        return billingAddress;
    }

    public int getTotalCents() {
        return totalCents;
    }
}
