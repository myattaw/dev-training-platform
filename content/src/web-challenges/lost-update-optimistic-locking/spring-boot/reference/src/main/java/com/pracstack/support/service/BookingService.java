package com.pracstack.support.service;

// BEGIN EDITABLE: imports
import com.pracstack.support.data.BookingRepository;
import com.pracstack.support.data.WorkshopRepository;
import com.pracstack.support.model.Booking;
import com.pracstack.support.model.Workshop;
import com.pracstack.support.web.ETags;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
// END EDITABLE: imports

/** Reading workshops and booking seats. */
@Service
public class BookingService {
    private final WorkshopRepository workshops;
    private final BookingRepository bookings;

    public BookingService(WorkshopRepository workshops, BookingRepository bookings) {
        this.workshops = workshops;
        this.bookings = bookings;
    }

    @Transactional(readOnly = true)
    public Optional<WorkshopView> find(long id) {
        return workshops.findById(id).map(this::view);
    }

    /**
     * Books one seat in a workshop for an attendee.
     *
     * @param ifMatch the raw If-Match header of the request, or null when it was not sent
     */
    @Transactional
    public BookingResult book(long workshopId, String ifMatch, BookingForm form) {
        // BEGIN EDITABLE: book
        Optional<Workshop> found = workshops.findById(workshopId);
        if (found.isEmpty()) return new BookingResult.NotFound();
        Workshop workshop = found.get();

        if (ifMatch == null) return new BookingResult.PreconditionRequired();
        if (!ETags.matches(ifMatch, workshop.getVersion())) {
            return new BookingResult.PreconditionFailed(workshop.getVersion());
        }

        Map<String, List<String>> errors = form.validate();
        if (!errors.isEmpty()) return new BookingResult.Invalid(errors);

        if (workshop.getSeatsLeft() == 0) return new BookingResult.SoldOut();
        workshop.takeSeat();
        bookings.save(new Booking(workshopId, form.attendee().strip()));
        workshops.flush(); // the versioned UPDATE of the workshop runs here; its version is now one higher
        return new BookingResult.Booked(view(workshop));
        // END EDITABLE: book
    }

    /** The API view of a workshop, with its bookings (runs a query). */
    private WorkshopView view(Workshop workshop) {
        return WorkshopView.of(workshop, bookings.findByWorkshopIdOrderByIdAsc(workshop.getId()));
    }
}
