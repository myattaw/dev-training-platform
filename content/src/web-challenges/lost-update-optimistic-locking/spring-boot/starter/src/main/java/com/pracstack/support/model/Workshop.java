package com.pracstack.support.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;

/** A training workshop with a fixed number of seats. Ids are assigned by the seed data. */
@Entity
public class Workshop extends VersionedEntity {
    @Id
    private Long id;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(nullable = false)
    private int capacity;

    @Column(nullable = false)
    private int seatsLeft;

    protected Workshop() {
        // for JPA
    }

    public Long getId() {
        return id;
    }

    public String getTitle() {
        return title;
    }

    public int getCapacity() {
        return capacity;
    }

    public int getSeatsLeft() {
        return seatsLeft;
    }

    /** Takes one seat. Throws IllegalStateException when none is left (check first). */
    public void takeSeat() {
        if (seatsLeft <= 0) throw new IllegalStateException("No seats left");
        seatsLeft--;
    }
}
