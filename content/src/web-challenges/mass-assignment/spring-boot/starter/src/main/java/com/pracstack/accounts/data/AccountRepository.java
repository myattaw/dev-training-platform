package com.pracstack.accounts.data;

import com.pracstack.accounts.model.UserAccount;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

/** Accounts. Inherited: {@code findById(id)}, {@code save(account)}. */
public interface AccountRepository extends JpaRepository<UserAccount, Long> {
    Optional<UserAccount> findByUsername(String username);
}
