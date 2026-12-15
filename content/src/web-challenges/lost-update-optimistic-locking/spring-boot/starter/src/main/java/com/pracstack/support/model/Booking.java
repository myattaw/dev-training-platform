package com.pracstack.support.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;

/** One seat booked in a workshop. Bookings are never edited, so they have no version. */
@Entity
public class Booking {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private long workshopId;

    @Column(nullable = false, length = 100)
    private String attendee;

    protected Booking() {
        // for JPA
    }

    public Booking(long workshopId, String attendee) {
        this.workshopId = workshopId;
        this.attendee = attendee;
    }

    public Long getId() {
        return id;
    }

    public long getWorkshopId() {
        return workshopId;
    }

    public String getAttendee() {
        return attendee;
    }
}
