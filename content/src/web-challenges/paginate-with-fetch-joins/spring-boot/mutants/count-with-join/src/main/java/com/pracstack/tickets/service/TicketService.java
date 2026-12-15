package com.pracstack.tickets.service;

// BEGIN EDITABLE: imports
import com.pracstack.tickets.data.TicketRepository;
import com.pracstack.tickets.model.Ticket;
import com.pracstack.tickets.service.TicketViews.TicketPage;
import com.pracstack.tickets.service.TicketViews.TicketSummary;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
// END EDITABLE: imports

@Service
public class TicketService {
    /** The console lists the newest tickets first. */
    private static final Sort NEWEST_FIRST = Sort.by(Sort.Direction.DESC, "id");

    private final TicketRepository repository;

    public TicketService(TicketRepository repository) {
        this.repository = repository;
    }

    /**
     * One page of tickets, newest first ({@code page} from 0, {@code size} 1-50, checked by the
     * controller), mapped with TicketViews.summary inside this read-only transaction.
     */
    @Transactional(readOnly = true)
    public TicketPage list(int page, int size) {
        // BEGIN EDITABLE: list
        Pageable pageable = PageRequest.of(page, size, NEWEST_FIRST);
        Page<Long> ids = repository.findPageOfIds(pageable);
        if (ids.isEmpty()) {
            return TicketPage.of(ids, List.of());
        }
        Map<Long, Ticket> byId = new HashMap<>();
        for (Ticket ticket : repository.findWithCommentsByIdIn(ids.getContent())) {
            byId.put(ticket.getId(), ticket);
        }
        repository.findWithLabelsByIdIn(ids.getContent());
        List<TicketSummary> content = ids.getContent().stream().map(byId::get).map(TicketViews::summary).toList();
        return TicketPage.of(ids, content);
        // END EDITABLE: list
    }
}
