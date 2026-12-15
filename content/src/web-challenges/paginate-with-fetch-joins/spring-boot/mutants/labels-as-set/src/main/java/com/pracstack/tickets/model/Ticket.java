package com.pracstack.tickets.model;

// BEGIN EDITABLE: imports
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.Set;
import java.util.List;
// END EDITABLE: imports

/** A support ticket. Ids are assigned by SeedData; a higher id is a newer ticket. */
@Entity
@Table(name = "tickets")
public class Ticket {
    @Id
    private Long id;

    @Column(nullable = false)
    private String title;

    /** "open", "in_progress", "waiting" or "resolved". */
    @Column(nullable = false)
    private String status;

    /** "low", "normal", "high" or "urgent". */
    @Column(nullable = false)
    private String priority;

    // BEGIN EDITABLE: associations
    // Labels such as "billing" or "mobile" (a ticket can have none). Stored in their own table.
    @ElementCollection
    @CollectionTable(name = "ticket_labels", joinColumns = @JoinColumn(name = "ticket_id"))
    @Column(name = "label", nullable = false)
    private Set<String> labels = new LinkedHashSet<>();

    // The ticket's comments (a new ticket has none).
    @OneToMany(mappedBy = "ticket")
    private List<TicketComment> comments = new ArrayList<>();

    public Set<String> getLabels() {
        return labels;
    }

    public List<TicketComment> getComments() {
        return comments;
    }
    // END EDITABLE: associations

    protected Ticket() {}

    public Ticket(Long id, String title, String status, String priority, List<String> labels) {
        this.id = id;
        this.title = title;
        this.status = status;
        this.priority = priority;
        this.labels.addAll(labels);
    }

    public Long getId() {
        return id;
    }

    public String getTitle() {
        return title;
    }

    public String getStatus() {
        return status;
    }

    public String getPriority() {
        return priority;
    }
}
