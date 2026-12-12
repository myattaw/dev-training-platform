package com.pracstack.shop.web;

import com.pracstack.shop.data.OutboxMessageRepository;
import com.pracstack.shop.model.OutboxMessage;
import com.pracstack.shop.service.DispatchResult;
import com.pracstack.shop.service.OutboxRelay;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** The outbox (provided, read-only): read it, and run the relay once. */
@RestController
public class OutboxController {
    private final OutboxMessageRepository outbox;
    private final OutboxRelay relay;

    public OutboxController(OutboxMessageRepository outbox, OutboxRelay relay) {
        this.outbox = outbox;
        this.relay = relay;
    }

    public record MessageView(long id, String recipient, String subject, String status, int attempts,
            String lastError) {
        static MessageView of(OutboxMessage m) {
            return new MessageView(m.getId(), m.getRecipient(), m.getSubject(), m.getStatus(), m.getAttempts(),
                    m.getLastError());
        }
    }

    @GetMapping("/api/outbox")
    public List<MessageView> messages(@RequestParam String recipient) {
        return outbox.findByRecipientOrderByIdAsc(recipient).stream().map(MessageView::of).toList();
    }

    @PostMapping("/api/outbox/dispatch")
    public DispatchResult dispatch() {
        return relay.dispatch();
    }
}
