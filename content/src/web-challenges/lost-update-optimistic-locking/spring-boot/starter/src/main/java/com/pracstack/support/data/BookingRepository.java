package com.pracstack.support.data;

import com.pracstack.support.model.Booking;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

/** Bookings of workshops. */
public interface BookingRepository extends JpaRepository<Booking, Long> {
    /** The bookings of one workshop, oldest first. */
    List<Booking> findByWorkshopIdOrderByIdAsc(long workshopId);
}
