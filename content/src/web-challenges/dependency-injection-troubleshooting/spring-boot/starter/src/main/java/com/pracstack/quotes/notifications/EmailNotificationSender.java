package com.pracstack.quotes.notifications;

// BEGIN EDITABLE: imports

// END EDITABLE: imports

/** Sends notifications by email (through the outbox). */
// BEGIN EDITABLE: sender-annotations
// TODO (task "Register the notification sender"): POST /api/notifications answers 500.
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
