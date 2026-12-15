package com.pracstack.checkout.data;

import com.pracstack.checkout.model.LoyaltyAccount;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LoyaltyAccountRepository extends JpaRepository<LoyaltyAccount, Long> {
    Optional<LoyaltyAccount> findByCustomerId(String customerId);
}
