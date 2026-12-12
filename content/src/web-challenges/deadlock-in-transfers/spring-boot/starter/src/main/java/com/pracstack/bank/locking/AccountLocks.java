package com.pracstack.bank.locking;

import com.pracstack.bank.diagnostics.LockRecorder;
import com.pracstack.bank.model.Account;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.persistence.PersistenceContext;
import java.util.Optional;
import org.springframework.stereotype.Repository;

/**
 * Row locks on accounts. {@link #lock} reads an account with a pessimistic
 * write lock ({@code select ... for update}): no other transaction can lock or
 * change that row until the current transaction commits or rolls back. If
 * another transaction holds the row, the call waits (at most the H2
 * LOCK_TIMEOUT, 2 seconds) and then fails with a
 * PessimisticLockingFailureException.
 *
 * <p>Call it inside a {@code @Transactional} method. Every lock taken here is
 * reported to the {@link LockRecorder}, which the diagnostics endpoint uses.
 */
@Repository
public class AccountLocks {
    @PersistenceContext
    private EntityManager entityManager;

    private final LockRecorder recorder;

    public AccountLocks(LockRecorder recorder) {
        this.recorder = recorder;
    }

    /** Locks and returns the account, or empty when there is no such account. */
    public Optional<Account> lock(long accountId) {
        Account account = entityManager.find(Account.class, accountId, LockModeType.PESSIMISTIC_WRITE);
        if (account == null) return Optional.empty();
        recorder.locked(accountId);
        return Optional.of(account);
    }
}
