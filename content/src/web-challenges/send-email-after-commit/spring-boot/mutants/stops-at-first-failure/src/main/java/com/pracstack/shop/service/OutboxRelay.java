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
    @Transactional
    public DispatchResult dispatch() {
        int sent = 0;
        int failed = 0;
        for (OutboxMessage message : outbox.findByStatusOrderByIdAsc(OutboxMessage.PENDING)) {
            try {
                mail.send(message.getRecipient(), message.getSubject(), message.getBody());
                message.recordSuccess(); // only after the gateway accepted it
                sent++;
            } catch (MailDeliveryException e) {
                // Stays PENDING: the next run retries it. The other messages still go out.
                message.recordFailure(e.getMessage());
                failed++;
                break; // Wrong: one bad message blocks every message after it
            }
        }
        return new DispatchResult(sent, failed);
    }
    // END EDITABLE: dispatch
}
