package com.pracstack.billing.model;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/** An invoice. Amounts are not stored: they are computed from the lines (InvoiceCalculator). */
@Entity
@Table(name = "invoices")
public class Invoice {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 20)
    private String number;

    @Column(nullable = false, length = 100)
    private String customer;

    @Column(nullable = false, length = 3)
    private String currency;

    @OneToMany(mappedBy = "invoice", cascade = CascadeType.ALL)
    private List<InvoiceLine> lines = new ArrayList<>();

    protected Invoice() {
    }

    public Invoice(String number, String customer, String currency) {
        this.number = number;
        this.customer = customer;
        this.currency = currency;
    }

    public void addLine(String description, int quantity, String unitPrice, String taxRate) {
        lines.add(new InvoiceLine(this, lines.size() + 1, description, quantity, unitPrice, taxRate));
    }

    public Long getId() {
        return id;
    }

    public String getNumber() {
        return number;
    }

    public String getCustomer() {
        return customer;
    }

    public String getCurrency() {
        return currency;
    }

    /** The lines in invoice order. */
    public List<InvoiceLine> getLines() {
        return lines.stream().sorted(Comparator.comparingInt(InvoiceLine::getPosition)).toList();
    }
}
