package com.pracstack.bank.service;

// BEGIN EDITABLE: imports
import com.pracstack.bank.data.TransferRepository;
import com.pracstack.bank.locking.AccountLocks;
import com.pracstack.bank.model.Account;
import com.pracstack.bank.model.Transfer;
import java.math.BigDecimal;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
// END EDITABLE: imports

/** Moves money between accounts. */
@Service
public class TransferService {
    private final AccountLocks locks;
    private final TransferRepository transfers;

    public TransferService(AccountLocks locks, TransferRepository transfers) {
        this.locks = locks;
        this.transfers = transfers;
    }

    /**
     * Moves {@code amount} (positive, at most 2 decimal places; already validated)
     * from account {@code fromId} to account {@code toId} (different accounts).
     * Both balances change in this one transaction, or neither does.
     */
    @Transactional
    public TransferResult transfer(long fromId, long toId, BigDecimal amount) {
        // BEGIN EDITABLE: transfer
        // Lock the two rows in one global order (ascending id), whatever the direction of the
        // transfer: two transfers between the same accounts then queue for the same first lock
        // instead of each holding one lock and waiting for the other one's (a deadlock).
        long firstId = Math.min(fromId, toId);
        long secondId = Math.max(fromId, toId);
        Optional<Account> first = locks.lock(firstId);
        if (first.isEmpty()) return new TransferResult.AccountNotFound(firstId);
        Optional<Account> second = locks.lock(secondId);
        if (second.isEmpty()) return new TransferResult.AccountNotFound(secondId);
        Account from = fromId == firstId ? first.get() : second.get();
        Account to = toId == firstId ? first.get() : second.get();

        // Check before changing anything: returning a result (not throwing) commits the transaction.
        from.debit(amount);
        if (from.getBalance().signum() < 0) {
            return new TransferResult.InsufficientFunds(fromId, from.getBalance().add(amount));
        }
        to.credit(amount);

        Transfer transfer = transfers.save(new Transfer(fromId, toId, amount));
        return new TransferResult.Completed(transfer, from.getBalance(), to.getBalance());
        // END EDITABLE: transfer
    }
}
