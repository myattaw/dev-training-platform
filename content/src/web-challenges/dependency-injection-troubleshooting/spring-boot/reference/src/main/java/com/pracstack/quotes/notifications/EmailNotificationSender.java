package com.pracstack.quotes.notifications;

// BEGIN EDITABLE: imports
import org.springframework.stereotype.Service;
// END EDITABLE: imports

/** Sends notifications by email (through the outbox). */
// BEGIN EDITABLE: sender-annotations
@Service
// END EDITABLE: sender-annotations
public class EmailNotificationSender implements NotificationSender {
    private final Outbox outbox;

    public EmailNotificationSender(Outbox outbox) {
        this.outbox = outbox;
    }

    @Override
    public Notification send(String recipient, String message) {
        return outbox.add("email", recipient, message);
    }
}
