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
    public void recordDeclined(String customerId, String reason) {
        save(new CheckoutAttempt(customerId, CheckoutAttempt.PAYMENT_DECLINED, reason));
    }

    // Wrong: called on this, so REQUIRES_NEW never applies and the insert joins the checkout.
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void save(CheckoutAttempt attempt) {
        attempts.save(attempt);
    }
    // END EDITABLE: record-declined
}
