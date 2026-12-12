package com.pracstack.bank.data;

import com.pracstack.bank.model.Account;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

/**
 * Accounts, read without locks. To change a balance, lock the account with
 * {@link com.pracstack.bank.locking.AccountLocks#lock} instead.
 */
public interface AccountRepository extends JpaRepository<Account, Long> {
    List<Account> findAllByOrderByIdAsc();

    @Query("select coalesce(sum(a.balance), 0) from Account a")
    BigDecimal totalBalance();

    long countByBalanceLessThan(BigDecimal value);
}
