package com.pracstack.shop.diagnostics;

import com.pracstack.shop.mail.MailGateway;
import com.pracstack.shop.mail.MailGateway.SentEmail;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Diagnostics (provided, read-only):
 * GET /api/_diagnostics/sent-emails?to=... lists what the fake mail server delivered, oldest first;
 * POST /api/_diagnostics/mail-gateway { "failNext": 2, "failTo": "x@example.com" } makes it fail
 * (both optional; {} makes it work again).
 */
@RestController
public class MailDiagnosticsController {
    private final MailGateway mail;

    public MailDiagnosticsController(MailGateway mail) {
        this.mail = mail;
    }

    public record GatewaySettings(Integer failNext, String failTo) {
    }

    @GetMapping("/api/_diagnostics/sent-emails")
    public List<SentEmail> sentEmails(@RequestParam(required = false) String to) {
        return mail.sent(to);
    }

    @PostMapping("/api/_diagnostics/mail-gateway")
    public Map<String, Object> configure(@RequestBody GatewaySettings settings) {
        int failNext = settings.failNext() == null ? 0 : settings.failNext();
        mail.configure(failNext, settings.failTo());
        Map<String, Object> state = new LinkedHashMap<>();
        state.put("failNext", failNext);
        state.put("failTo", settings.failTo());
        return state;
    }
}
