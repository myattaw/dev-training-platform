package com.pracstack.checkout.payment;

import java.util.HashMap;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * Diagnostics (provided, read-only): what the payment service received, and the correlation id
 * the caller was logging under when it made the call (read from the MDC by PaymentClient).
 */
@Component
public class PaymentCallLog {

    public record Call(String orderRef, long amountMinor, String currency, String outcome,
            String receivedCorrelationId, String callerCorrelationId) {
    }

    private final Map<String, String> callerIds = new HashMap<>();
    private Call last;

    synchronized void caller(String orderRef, String callerCorrelationId) {
        callerIds.put(orderRef, callerCorrelationId);
    }

    synchronized void received(String orderRef, long amountMinor, String currency, String outcome,
            String receivedCorrelationId) {
        last = new Call(orderRef, amountMinor, currency, outcome, receivedCorrelationId, callerIds.get(orderRef));
    }

    public synchronized Call last() {
        return last;
    }
}
