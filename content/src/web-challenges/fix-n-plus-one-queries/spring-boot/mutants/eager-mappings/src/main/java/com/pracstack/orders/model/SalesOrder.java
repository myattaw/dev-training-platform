package com.pracstack.orders.model;

// BEGIN EDITABLE: imports
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
// END EDITABLE: imports

/** A sales order: its customer, when it was placed, its status and its lines. Ids are assigned by SeedData. */
@Entity
@Table(name = "sales_orders")
public class SalesOrder {
    @Id
    private Long id;

    @Column(name = "order_number", nullable = false, unique = true)
    private String number;

    /** "draft", "placed", "paid", "shipped" or "delivered". */
    @Column(nullable = false)
    private String status;

    @Column(name = "placed_on", nullable = false)
    private LocalDate placedOn;

    // BEGIN EDITABLE: associations
    // Every order belongs to one customer. LAZY: the customer is loaded when it is first used.
    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "customer_id", nullable = false)
    private Customer customer;

    // The order's lines (a draft has none). Collections are LAZY by default: they are loaded
    // when they are first used.
    @OneToMany(mappedBy = "order", fetch = FetchType.EAGER)
    private List<OrderLine> lines = new ArrayList<>();
    // END EDITABLE: associations

    protected SalesOrder() {}

    public SalesOrder(Long id, String number, String status, LocalDate placedOn, Customer customer) {
        this.id = id;
        this.number = number;
        this.status = status;
        this.placedOn = placedOn;
        this.customer = customer;
    }

    public Long getId() {
        return id;
    }

    public String getNumber() {
        return number;
    }

    public String getStatus() {
        return status;
    }

    public LocalDate getPlacedOn() {
        return placedOn;
    }

    public Customer getCustomer() {
        return customer;
    }

    public List<OrderLine> getLines() {
        return lines;
    }
}
