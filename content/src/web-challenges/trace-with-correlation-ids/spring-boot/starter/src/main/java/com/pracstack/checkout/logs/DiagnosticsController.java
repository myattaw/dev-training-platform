package com.pracstack.checkout.logs;

import com.pracstack.checkout.payment.PaymentCallLog;
import com.pracstack.checkout.tracing.RequestContextCheckFilter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Diagnostics (provided, read-only):
 *
 * GET /api/_diagnostics/logs?correlationId=...   the captured log lines with that id, oldest first
 * GET /api/_diagnostics/logs?contains=...        the captured lines whose message contains the text
 * GET /api/_diagnostics/last-request             the last request (outside /api/_diagnostics/): its
 *     response's X-Correlation-Id, whether every log line it produced carries that id, and whether
 *     the MDC was clean when it was done
 * GET /api/_diagnostics/payment-calls/last       the last call the payment service received: the
 *     X-Correlation-Id header it got and the id the caller was logging under
 */
@RestController
public class DiagnosticsController {
    private final LogCapture logs;
    private final PaymentCallLog paymentCalls;

    public DiagnosticsController(LogCapture logs, PaymentCallLog paymentCalls) {
        this.logs = logs;
        this.paymentCalls = paymentCalls;
    }

    @GetMapping("/api/_diagnostics/logs")
    public ResponseEntity<Map<String, Object>> logs(@RequestParam(required = false) String correlationId,
            @RequestParam(required = false) String contains) {
        if (correlationId == null && contains == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "give correlationId or contains"));
        }
        List<LogCapture.Line> found = logs.find(line -> (correlationId == null
                || correlationId.equals(line.correlationId()))
                && (contains == null || line.message().contains(contains)));
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("correlationId", correlationId);
        body.put("contains", contains);
        body.put("count", found.size());
        body.put("allCorrelated", !found.isEmpty() && found.stream().allMatch(l -> l.correlationId() != null));
        body.put("lines", found);
        return ResponseEntity.ok(body);
    }

    @GetMapping("/api/_diagnostics/last-request")
    public ResponseEntity<Map<String, Object>> lastRequest() {
        RequestContextCheckFilter.LastRequest last = RequestContextCheckFilter.last();
        if (last == null) {
            return ResponseEntity.status(404).body(Map.of("message", "No request has been recorded yet."));
        }
        List<LogCapture.Line> lines = logs.find(
                line -> line.sequence() >= last.firstLine() && line.sequence() < last.endLine());
        String id = last.responseCorrelationId();
        long withId = lines.stream().filter(l -> id != null && id.equals(l.correlationId())).count();
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("method", last.method());
        body.put("path", last.path());
        body.put("status", last.status());
        body.put("responseCorrelationId", id);
        body.put("logLines", lines.size());
        body.put("linesWithResponseId", withId);
        body.put("everyLineHasResponseId", id != null && !lines.isEmpty() && withId == lines.size());
        body.put("correlationIdLeftInMdc", last.correlationIdLeftInMdc());
        body.put("contextClearedAfterRequest", last.correlationIdLeftInMdc() == null);
        body.put("lines", lines);
        return ResponseEntity.ok(body);
    }

    @GetMapping("/api/_diagnostics/payment-calls/last")
    public ResponseEntity<Map<String, Object>> lastPaymentCall() {
        PaymentCallLog.Call call = paymentCalls.last();
        if (call == null) {
            return ResponseEntity.status(404).body(Map.of("message", "The payment service has not been called yet."));
        }
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("orderRef", call.orderRef());
        body.put("amountMinor", call.amountMinor());
        body.put("currency", call.currency());
        body.put("outcome", call.outcome());
        body.put("receivedCorrelationId", call.receivedCorrelationId());
        body.put("callerCorrelationId", call.callerCorrelationId());
        body.put("propagated", call.receivedCorrelationId() != null
                && Objects.equals(call.receivedCorrelationId(), call.callerCorrelationId()));
        return ResponseEntity.ok(body);
    }
}
