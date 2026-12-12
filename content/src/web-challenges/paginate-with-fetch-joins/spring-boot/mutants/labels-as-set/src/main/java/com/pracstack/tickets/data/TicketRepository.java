package com.pracstack.tickets.data;

// BEGIN EDITABLE: imports
import com.pracstack.tickets.model.Ticket;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
// END EDITABLE: imports

/** Queries for tickets. Add, change or remove query methods here; TicketService is the only caller. */
public interface TicketRepository extends JpaRepository<Ticket, Long> {
    // BEGIN EDITABLE: queries
    /**
     * One page of tickets with their comments and labels, for the support console.
     * PR #2291 ("remove the last N+1 on the ticket list") added the labels fetch.
     */
    @Query(value = """
            select t from Ticket t
            left join fetch t.comments
            left join fetch t.labels""",
            countQuery = "select count(t) from Ticket t")
    Page<Ticket> findPageWithDetails(Pageable pageable);
    // END EDITABLE: queries
}
