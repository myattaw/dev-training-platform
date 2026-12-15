package com.pracstack.bank.service;

import com.pracstack.bank.model.Transfer;
import java.math.BigDecimal;

/** What {@link TransferService#transfer} can answer. */
public sealed interface TransferResult {
    /** Money moved; the balances after the transfer. */
    record Completed(Transfer transfer, BigDecimal fromBalance, BigDecimal toBalance) implements TransferResult {
    }

    /** The account to debit has less than the amount (422); {@code balance} is its unchanged balance. */
    record InsufficientFunds(long accountId, BigDecimal balance) implements TransferResult {
    }

    /** One of the accounts does not exist (404). */
    record AccountNotFound(long accountId) implements TransferResult {
    }
}
