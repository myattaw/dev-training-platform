package com.pracstack.payments.service;

// BEGIN EDITABLE: imports
import com.pracstack.payments.data.IdempotencyRecordRepository;
import com.pracstack.payments.data.PaymentRepository;
import com.pracstack.payments.model.IdempotencyRecord;
import com.pracstack.payments.model.Payment;
import com.pracstack.payments.processor.ChargeResult;
import com.pracstack.payments.processor.FakePaymentProcessor;
import com.pracstack.payments.web.PaymentRequest;
import com.pracstack.payments.web.PaymentView;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
// END EDITABLE: imports

/** Takes payments: validates, charges the card through the processor, stores the payment. */
@Service
public class PaymentService {
    private final PaymentRepository payments;
    private final IdempotencyRecordRepository records;
    private final FakePaymentProcessor processor;
    private final PaymentValidator validator;

    public PaymentService(
            PaymentRepository payments,
            IdempotencyRecordRepository records,
            FakePaymentProcessor processor,
            PaymentValidator validator) {
        this.payments = payments;
        this.records = records;
        this.processor = processor;
        this.validator = validator;
    }

    /**
     * POST /api/payments with an Idempotency-Key (the controller has checked it is present).
     * Runs in one database transaction: an exception rolls back everything it stored.
     */
    @Transactional
    public PaymentResponse pay(String idempotencyKey, PaymentRequest request) {
        Map<String, List<String>> errors = validator.validate(request);
        if (!errors.isEmpty()) {
            // Invalid requests are not stored: the client may fix the body and retry with the same key.
            return new PaymentResponse(400, Map.of("errors", errors));
        }
        String fingerprint = RequestFingerprint.of(request);
        BigDecimal amount = new BigDecimal(request.amount());

        // BEGIN EDITABLE: replay
        // TODO (tasks "Replay a retry" and "Reject a reused key"): if this key was used before,
        // answer from the stored record instead of charging again.
        // END EDITABLE: replay

        // BEGIN EDITABLE: reserve
        // TODO (task "Reserve the key before charging"): store the key in the database first.
        // END EDITABLE: reserve

        ChargeResult charge = processor.charge(
                idempotencyKey, request.orderId(), amount, request.currency(), request.cardToken());
        Payment payment = payments.save(new Payment(request.orderId(), amount, request.currency(), charge));
        int status = charge.approved() ? 201 : 402;

        // BEGIN EDITABLE: store-outcome
        // TODO (task "Store the outcome"): remember the status and the payment for retries.
        // END EDITABLE: store-outcome

        return new PaymentResponse(status, PaymentView.of(payment));
    }
}
