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
        // Lock both rows so no other transfer can change these balances until we commit.
        Optional<Account> from = locks.lock(fromId);
        if (from.isEmpty()) return new TransferResult.AccountNotFound(fromId);
        Optional<Account> to = locks.lock(toId);
        if (to.isEmpty()) return new TransferResult.AccountNotFound(toId);

        from.get().debit(amount);
        if (from.get().getBalance().signum() < 0) {
            return new TransferResult.InsufficientFunds(fromId, from.get().getBalance());
        }
        to.get().credit(amount);

        Transfer transfer = transfers.save(new Transfer(fromId, toId, amount));
        return new TransferResult.Completed(transfer, from.get().getBalance(), to.get().getBalance());
        // END EDITABLE: transfer
    }
}
