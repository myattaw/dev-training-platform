package com.pracstack.checkout.service;

// BEGIN EDITABLE: imports
import com.pracstack.checkout.data.CheckoutAttemptRepository;
import com.pracstack.checkout.model.CheckoutAttempt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
// END EDITABLE: imports

/** The checkout-attempt log the fraud team reads (GET /api/checkout-attempts). */
@Service
public class AttemptLog {
    private final CheckoutAttemptRepository attempts;

    public AttemptLog(CheckoutAttemptRepository attempts) {
        this.attempts = attempts;
    }

    // BEGIN EDITABLE: record-declined
    /** Records a declined payment. Called by CheckoutService while the checkout is still running. */
    // Its own transaction: committed even when the checkout that called it rolls back.
    // AttemptLog is a separate bean, so the call goes through the proxy.
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordDeclined(String customerId, String reason) {
        attempts.save(new CheckoutAttempt(customerId, CheckoutAttempt.PAYMENT_DECLINED, reason));
    }
    // END EDITABLE: record-declined
}
