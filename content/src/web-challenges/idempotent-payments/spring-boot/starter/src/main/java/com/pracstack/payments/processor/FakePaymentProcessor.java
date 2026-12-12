package com.pracstack.payments.processor;

import com.pracstack.payments.data.IdempotencyRecordRepository;
import java.math.BigDecimal;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.atomic.AtomicLong;
import org.springframework.stereotype.Component;

/**
 * The payment processor's sandbox (provided, read-only). Every call to charge()
 * charges the customer's card, so it must happen at most once per payment.
 *
 * Card tokens: "tok_insufficient_funds" and "tok_card_declined" are declined
 * with that reason; any other token is approved.
 *
 * The sandbox keeps a log of every charge (GET /api/_diagnostics/charges). For
 * each charge it also notes whether the Idempotency-Key was already reserved in
 * the database (an idempotency record with that key exists) at the moment of
 * the charge: if it was not, two concurrent retries could both get here.
 */
@Component
public class FakePaymentProcessor {
    /** One logged charge. */
    public record Charge(
            long sequence,
            String idempotencyKey,
            String orderId,
            String amount,
            String currency,
            String outcome,
            boolean keyReserved) {
    }

    private final IdempotencyRecordRepository records;
    private final List<Charge> log = new CopyOnWriteArrayList<>();
    private final AtomicLong sequence = new AtomicLong();

    public FakePaymentProcessor(IdempotencyRecordRepository records) {
        this.records = records;
    }

    /** Charges the card. Never call it twice for the same payment. */
    public ChargeResult charge(
            String idempotencyKey, String orderId, BigDecimal amount, String currency, String cardToken) {
        boolean keyReserved = idempotencyKey != null && records.existsByIdempotencyKey(idempotencyKey);
        long n = sequence.incrementAndGet();
        ChargeResult result = switch (cardToken) {
            case "tok_insufficient_funds" -> new ChargeResult(false, null, "insufficient_funds");
            case "tok_card_declined" -> new ChargeResult(false, null, "card_declined");
            default -> new ChargeResult(true, String.format("ch_%06d", n), null);
        };
        log.add(new Charge(n, idempotencyKey, orderId, amount.toPlainString(), currency,
                result.approved() ? "approved" : "declined", keyReserved));
        return result;
    }

    /** Every charge so far, oldest first. */
    public List<Charge> charges() {
        return List.copyOf(log);
    }
}
