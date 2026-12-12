package com.pracstack.checkout.service;

// BEGIN EDITABLE: imports
import com.pracstack.checkout.data.LoyaltyAccountRepository;
import com.pracstack.checkout.model.LoyaltyAccount;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
// END EDITABLE: imports

/** Loyalty points: one point per whole dollar of a paid order. */
@Service
public class LoyaltyService {
    private final LoyaltyAccountRepository accounts;

    public LoyaltyService(LoyaltyAccountRepository accounts) {
        this.accounts = accounts;
    }

    // BEGIN EDITABLE: award
    /** Adds points to the customer's account; throws LoyaltyAccountMissingException when there is none. */
    // A missing account is an expected outcome: it must not mark the caller's transaction rollback-only.
    @Transactional(noRollbackFor = LoyaltyAccountMissingException.class)
    public void award(String customerId, int points) {
        LoyaltyAccount account = accounts.findByCustomerId(customerId)
                .orElseThrow(() -> new LoyaltyAccountMissingException(customerId));
        account.addPoints(points);
    }
    // END EDITABLE: award
}
