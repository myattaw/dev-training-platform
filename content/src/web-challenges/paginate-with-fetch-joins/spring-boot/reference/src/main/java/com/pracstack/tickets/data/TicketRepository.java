package com.pracstack.tickets.data;

// BEGIN EDITABLE: imports
import com.pracstack.tickets.model.Ticket;
import java.util.Collection;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
// END EDITABLE: imports

/** Queries for tickets. Add, change or remove query methods here; TicketService is the only caller. */
public interface TicketRepository extends JpaRepository<Ticket, Long> {
    // BEGIN EDITABLE: queries
    /**
     * One page of tickets with their comments: one bag per query. Hibernate pages the
     * tickets in a subquery, then joins their comments.
     */
    @Query(value = "select t from Ticket t left join fetch t.comments",
            countQuery = "select count(t) from Ticket t")
    Page<Ticket> findPageWithComments(Pageable pageable);

    /**
     * The labels of these tickets, in one more statement. In the same transaction this
     * initializes the labels of the ticket instances the page already holds.
     */
    @Query("select t from Ticket t left join fetch t.labels where t.id in :ids")
    List<Ticket> fetchLabels(Collection<Long> ids);
    // END EDITABLE: queries
}
