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
    /** One page of ticket ids. */
    @Query(value = "select t.id from Ticket t", countQuery = "select count(t) from Ticket t left join t.comments")
    Page<Long> findPageOfIds(Pageable pageable);

    @Query("select t from Ticket t left join fetch t.comments where t.id in :ids")
    List<Ticket> findWithCommentsByIdIn(Collection<Long> ids);

    @Query("select t from Ticket t left join fetch t.labels where t.id in :ids")
    List<Ticket> findWithLabelsByIdIn(Collection<Long> ids);
    // END EDITABLE: queries
}
