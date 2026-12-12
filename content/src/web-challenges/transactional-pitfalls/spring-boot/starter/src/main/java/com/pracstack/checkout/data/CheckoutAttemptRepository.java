package com.pracstack.checkout.data;

import com.pracstack.checkout.model.CheckoutAttempt;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CheckoutAttemptRepository extends JpaRepository<CheckoutAttempt, Long> {
    List<CheckoutAttempt> findByCustomerIdOrderByIdAsc(String customerId);
}
