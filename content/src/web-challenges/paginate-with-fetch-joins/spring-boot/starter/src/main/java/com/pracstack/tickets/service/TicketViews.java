package com.pracstack.tickets.service;

import com.pracstack.tickets.model.Ticket;
import com.pracstack.tickets.model.TicketComment;
import java.util.Comparator;
import java.util.List;
import org.springframework.data.domain.Page;

/**
 * The JSON shapes of the ticket list, and how entities become them. Mapping
 * reads both collections of a ticket (labels and comments): call it inside a
 * transaction.
 */
public final class TicketViews {
    private TicketViews() {}

    public record TicketSummary(
            long id, String title, String status, String priority, List<String> labels, int commentCount,
            String lastCommentBy) {}

    public record TicketPage(List<TicketSummary> content, int page, int size, long totalElements, int totalPages) {
        /** A page whose content is already mapped. */
        public static TicketPage of(Page<TicketSummary> page) {
            return of(page, page.getContent());
        }

        /**
         * The numbers (page, size, totals) of {@code page}, with {@code content} as the
         * content: for a page of ids whose tickets were loaded separately.
         */
        public static TicketPage of(Page<?> page, List<TicketSummary> content) {
            return new TicketPage(content, page.getNumber(), page.getSize(), page.getTotalElements(),
                    page.getTotalPages());
        }
    }

    /** Labels sorted alphabetically; the author of the latest comment (highest id), or null. */
    public static TicketSummary summary(Ticket t) {
        List<String> labels = t.getLabels().stream().sorted().toList();
        String lastCommentBy = t.getComments().stream()
                .max(Comparator.comparing(TicketComment::getId))
                .map(TicketComment::getAuthor)
                .orElse(null);
        return new TicketSummary(t.getId(), t.getTitle(), t.getStatus(), t.getPriority(), labels,
                t.getComments().size(), lastCommentBy);
    }
}
