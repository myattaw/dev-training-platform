package com.pracstack.tickets.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

/** A comment on a ticket. A higher id is a later comment. */
@Entity
@Table(name = "ticket_comments")
public class TicketComment {
    @Id
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "ticket_id", nullable = false)
    private Ticket ticket;

    @Column(nullable = false)
    private String author;

    @Column(nullable = false, length = 500)
    private String body;

    protected TicketComment() {}

    public TicketComment(Long id, Ticket ticket, String author, String body) {
        this.id = id;
        this.ticket = ticket;
        this.author = author;
        this.body = body;
    }

    public Long getId() {
        return id;
    }

    public Ticket getTicket() {
        return ticket;
    }

    public String getAuthor() {
        return author;
    }

    public String getBody() {
        return body;
    }
}
