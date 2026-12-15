package com.pracstack.shop.mail;

import java.util.ArrayList;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * The mail server client (provided, read-only). In this sandbox it is a fake:
 * it records what it sends (GET /api/_diagnostics/sent-emails) and can be told
 * to fail (POST /api/_diagnostics/mail-gateway). Sending is not transactional:
 * once send returns, the customer has the email, whatever happens afterwards.
 */
@Component
public class MailGateway {
    private static final Logger log = LoggerFactory.getLogger(MailGateway.class);

    public record SentEmail(String to, String subject, String body) {
    }

    private final List<SentEmail> sent = new ArrayList<>();
    private int failNext;
    private String failTo;

    /** Sends an email, or throws MailDeliveryException (then nothing was sent). */
    public synchronized void send(String to, String subject, String body) {
        if (failNext > 0 || to.equals(failTo)) {
            if (failNext > 0) failNext--;
            log.warn("Mail server unavailable: could not send \"{}\" to {}", subject, to);
            throw new MailDeliveryException("Mail server unavailable");
        }
        sent.add(new SentEmail(to, subject, body));
        log.info("Sent \"{}\" to {}", subject, to);
    }

    /** Diagnostics: the emails sent so far (to one recipient when {@code to} is not null). */
    public synchronized List<SentEmail> sent(String to) {
        return sent.stream().filter(e -> to == null || e.to().equals(to)).toList();
    }

    /** Diagnostics: the next {@code failNext} sends fail, and every send to {@code failTo} fails (null: none). */
    public synchronized void configure(int failNext, String failTo) {
        this.failNext = failNext;
        this.failTo = failTo;
    }
}
