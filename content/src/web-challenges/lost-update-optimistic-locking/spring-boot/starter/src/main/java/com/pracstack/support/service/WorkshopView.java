package com.pracstack.support.service;

import com.pracstack.support.model.Booking;
import com.pracstack.support.model.Workshop;
import java.util.List;

/**
 * A workshop as the API returns it, with its bookings oldest first. Built from
 * the entity at the moment {@link #of} is called: the {@code version} is
 * whatever the entity holds then.
 */
public record WorkshopView(long id, String title, int capacity, int seatsLeft, List<BookingView> bookings, long version) {
    public record BookingView(long id, String attendee) {
    }

    public static WorkshopView of(Workshop workshop, List<Booking> bookings) {
        return new WorkshopView(workshop.getId(), workshop.getTitle(), workshop.getCapacity(),
                workshop.getSeatsLeft(),
                bookings.stream().map(b -> new BookingView(b.getId(), b.getAttendee())).toList(),
                workshop.getVersion());
    }
}
