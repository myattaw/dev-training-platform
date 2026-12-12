package com.pracstack.shop.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * A message waiting in the transactional outbox (table outbox_messages).
 * PENDING until the mail gateway accepted it, then SENT. {@code attempts}
 * counts delivery attempts, successful or not; {@code lastError} is the last
 * failure (null when none).
 */
@Entity
@Table(name = "outbox_messages")
public class OutboxMessage {
    public static final String PENDING = "PENDING";
    public static final String SENT = "SENT";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 100)
    private String recipient;

    @Column(nullable = false, length = 200)
    private String subject;

    @Column(nullable = false, length = 1000)
    private String body;

    @Column(nullable = false, length = 20)
    private String status;

    @Column(nullable = false)
    private int attempts;

    @Column(length = 500)
    private String lastError;

    protected OutboxMessage() {
    }

    /** A new message, PENDING with no attempts. Save it with OutboxMessageRepository. */
    public static OutboxMessage pending(String recipient, String subject, String body) {
        OutboxMessage message = new OutboxMessage();
        message.recipient = recipient;
        message.subject = subject;
        message.body = body;
        message.status = PENDING;
        return message;
    }

    /** The gateway accepted the message: one more attempt, status SENT. */
    public void recordSuccess() {
        attempts++;
        status = SENT;
        lastError = null;
    }

    /** The gateway refused the message: one more attempt, still PENDING (retried later). */
    public void recordFailure(String error) {
        attempts++;
        lastError = error;
    }

    public Long getId() {
        return id;
    }

    public String getRecipient() {
        return recipient;
    }

    public String getSubject() {
        return subject;
    }

    public String getBody() {
        return body;
    }

    public String getStatus() {
        return status;
    }

    public int getAttempts() {
        return attempts;
    }

    public String getLastError() {
        return lastError;
    }
}
