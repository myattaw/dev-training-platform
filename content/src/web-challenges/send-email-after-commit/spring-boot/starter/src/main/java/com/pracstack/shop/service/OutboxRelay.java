package com.pracstack.shop.service;

// BEGIN EDITABLE: imports
import com.pracstack.shop.data.OutboxMessageRepository;
import com.pracstack.shop.mail.MailDeliveryException;
import com.pracstack.shop.mail.MailGateway;
import com.pracstack.shop.model.OutboxMessage;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
// END EDITABLE: imports

/**
 * The outbox relay: sends the pending outbox messages through the mail gateway.
 * In production a scheduler calls dispatch() every few seconds; here
 * POST /api/outbox/dispatch calls it (the tests do, and so can you).
 */
@Service
public class OutboxRelay {
    private final OutboxMessageRepository outbox;
    private final MailGateway mail;

    public OutboxRelay(OutboxMessageRepository outbox, MailGateway mail) {
        this.outbox = outbox;
        this.mail = mail;
    }

    // BEGIN EDITABLE: dispatch
    /** Sends every PENDING message, oldest first, and reports how many were sent and how many failed. */
    public DispatchResult dispatch() {
        // TODO (tasks "Send the pending messages" and "Survive a mail server outage").
        return new DispatchResult(0, 0);
    }
    // END EDITABLE: dispatch
}
