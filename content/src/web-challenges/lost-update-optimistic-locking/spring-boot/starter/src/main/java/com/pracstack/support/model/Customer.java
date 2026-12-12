package com.pracstack.support.model;

import com.pracstack.support.service.CustomerForm;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;

/** A customer account, edited by support agents. Ids are assigned by the seed data. */
@Entity
public class Customer extends VersionedEntity {
    @Id
    private Long id;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(nullable = false, length = 200)
    private String email;

    @Column(length = 40)
    private String phone;

    @Column(nullable = false, length = 20)
    private String tier;

    protected Customer() {
        // for JPA
    }

    public Long getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getEmail() {
        return email;
    }

    public String getPhone() {
        return phone;
    }

    public String getTier() {
        return tier;
    }

    /** Replaces the editable fields with the (already validated) form values. */
    public void apply(CustomerForm form) {
        this.name = form.name().strip();
        this.email = form.email().strip();
        this.phone = form.phone() == null || form.phone().isBlank() ? null : form.phone().strip();
        this.tier = form.tier().strip();
    }
}
